import "server-only";
import { GoogleGenAI } from "@google/genai";
import { CATEGORIES, type Opportunity, type Profile, type ResumeAnalysis } from "./types";

// Fast, generally-available models first; newer "flash" models are often overloaded (503) or slow.
// Each attempt gets its own time limit so one hung model can't eat the whole request.
const MODELS = [
  process.env.GEMINI_MODEL,
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash",
  "gemini-3.6-flash",
  "gemini-3.7-flash",
  "gemini-3.8-flash",
].filter(
  (m, i, a): m is string => !!m && a.indexOf(m) === i,
);

const PER_MODEL_MS = 30_000;
const TOTAL_BUDGET_MS = 100_000;
const RETRY_DELAY_MS = 1_500;
/** If the first key hasn't answered by now, fire the same request on a second key; first answer wins. */
const HEDGE_AFTER_MS = 6_000;
/** Key hit its rate limit / quota: rest it briefly. */
const RATE_LIMIT_COOLDOWN_MS = 60_000;
/** Key rejected (invalid, no access, billing/free-tier issue): rest it for a long time. */
const REJECTED_COOLDOWN_MS = 30 * 60_000;

// ---------------------------------------------------------------------------
// Key pool: GEMINI_API_KEY plus any extra keys in GEMINI_API_KEYS (comma or
// whitespace separated). Requests rotate across keys, prefer the least busy one,
// and skip keys that are cooling down after a 429 or a rejection.
// ---------------------------------------------------------------------------
type PooledKey = { id: number; client: GoogleGenAI; until: number; inflight: number };

let pool: PooledKey[] | null = null;
let cursor = 0;

function keyPool(): PooledKey[] {
  if (pool) return pool;
  const keys = [process.env.GEMINI_API_KEY, ...(process.env.GEMINI_API_KEYS ?? "").split(/[\s,]+/)]
    .map((k) => k?.trim())
    .filter((k, i, a): k is string => !!k && a.indexOf(k) === i);
  if (!keys.length) throw new Error("GEMINI_API_KEY is not set");
  pool = keys.map((apiKey, id) => ({ id: id + 1, client: new GoogleGenAI({ apiKey }), until: 0, inflight: 0 }));
  return pool;
}

/** Next usable key: round-robin start, least in-flight wins, cooling keys skipped. */
function pickKey(exclude: Set<PooledKey>): PooledKey | null {
  const keys = keyPool();
  const now = Date.now();
  const start = cursor++ % keys.length;
  let best: PooledKey | null = null;
  for (let n = 0; n < keys.length; n++) {
    const k = keys[(start + n) % keys.length];
    if (k.until > now || exclude.has(k)) continue;
    if (!best || k.inflight < best.inflight) best = k;
  }
  return best;
}

type Failure = "key" | "model" | "fatal";

/** Is this a problem with the key (try another key), the model (try another model), or the request? */
function classify(err: unknown): Failure {
  const msg = String(err);
  if (/permission_denied|unauthenticated|api[_ ]?key|\b40[13]\b|free tier|billing|429|quota|exhausted|rate limit|too many requests/i.test(msg)) {
    return "key";
  }
  if (/not found|404|no longer available|not supported|unavailable|high demand|overloaded|\b50[03]\b|internal|abort|timeout|timed out|empty response|json/i.test(msg)) {
    return "model";
  }
  return "fatal";
}

function coolDown(key: PooledKey, err: unknown) {
  const rateLimited = /429|quota|exhausted|rate limit|too many requests/i.test(String(err));
  key.until = Date.now() + (rateLimited ? RATE_LIMIT_COOLDOWN_MS : REJECTED_COOLDOWN_MS);
  console.warn(`gemini key #${key.id} ${rateLimited ? "rate-limited" : "rejected"}; resting it`);
}

type Call<T> = (client: GoogleGenAI, signal: AbortSignal) => Promise<T>;

/**
 * Run one model on the pool. Starts on one key and, if it is slow, hedges onto a
 * second key; the first success wins and the loser is aborted. Key-level failures
 * rest that key and move on to another key; model-level failures are thrown so the
 * caller can try the next model.
 */
async function runOnPool<T>(model: string, call: Call<T>, timeoutMs: number): Promise<T> {
  const tried = new Set<PooledKey>();
  let lastErr: unknown;
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline - 1_000) {
    const first = pickKey(tried);
    if (!first) break;
    tried.add(first);

    try {
      return await new Promise<T>((resolve, reject) => {
        const controllers: AbortController[] = [];
        let running = 0;
        let settled = false;
        let modelErr: unknown = null;
        let keyErr: unknown = null;

        const finish = () => {
          if (settled || running > 0) return;
          settled = true;
          clearTimeout(hedgeTimer);
          reject(modelErr ?? keyErr);
        };

        const launch = (key: PooledKey) => {
          const ctrl = new AbortController();
          controllers.push(ctrl);
          const timer = setTimeout(() => ctrl.abort(new Error("timeout")), Math.max(1_000, deadline - Date.now()));
          running++;
          key.inflight++;
          call(key.client, ctrl.signal)
            .then((value) => {
              if (settled) return;
              settled = true;
              clearTimeout(hedgeTimer);
              controllers.forEach((c) => c !== ctrl && c.abort(new Error("hedge lost")));
              resolve(value);
            })
            .catch((err) => {
              if (settled) return;
              const kind = classify(err);
              console.warn(`gemini ${model} on key #${key.id} failed:`, String(err).slice(0, 160));
              if (kind === "key") {
                coolDown(key, err);
                keyErr = err;
              } else if (kind === "model") {
                modelErr = err;
              } else {
                settled = true;
                clearTimeout(hedgeTimer);
                controllers.forEach((c) => c.abort(new Error("cancelled")));
                reject(err);
              }
            })
            .finally(() => {
              clearTimeout(timer);
              key.inflight--;
              running--;
              finish();
            });
        };

        launch(first);
        const hedgeTimer = setTimeout(() => {
          if (settled) return;
          const second = pickKey(tried);
          if (!second) return;
          tried.add(second);
          launch(second);
        }, HEDGE_AFTER_MS);
      });
    } catch (err) {
      lastErr = err;
      // Only a key problem is worth retrying on the same model with a fresh key.
      if (classify(err) !== "key") throw err;
    }
  }
  throw lastErr ?? new Error("No Gemini API key is available right now");
}

type Part = { text: string };

async function generateJSON<T>(parts: Part[], schema: object, system: string): Promise<T> {
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  let lastErr: unknown;

  for (let pass = 0; pass < 2; pass++) {
    if (pass > 0) {
      if (deadline - Date.now() < RETRY_DELAY_MS + 3_000) break;
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
    }
    let sawTransient = false;
    for (const model of MODELS) {
      const remaining = deadline - Date.now();
      if (remaining < 3_000) break;
      try {
        return await runOnPool(
          model,
          async (ai, signal) => {
            const res = await ai.models.generateContent({
              model,
              contents: [{ role: "user", parts }],
              config: {
                systemInstruction: system,
                responseMimeType: "application/json",
                responseJsonSchema: schema,
                temperature: 0.2,
                abortSignal: signal,
              },
            });
            if (!res.text) throw new Error("Empty response from Gemini");
            return JSON.parse(res.text) as T;
          },
          Math.min(PER_MODEL_MS, remaining),
        );
      } catch (err) {
        lastErr = err;
        const kind = classify(err);
        if (kind === "fatal") throw err;
        if (/unavailable|high demand|overloaded|503|429|timeout|timed out|abort|quota|exhausted/i.test(String(err))) {
          sawTransient = true;
        }
        // Model missing, busy, slow or every key rate-limited: fall through to the next model.
      }
    }
    if (!sawTransient) break;
  }
  throw lastErr ?? new Error("Gemini did not respond in time");
}

const str = { type: "string" };
const strArr = { type: "array", items: str };

const RESUME_SCHEMA = {
  type: "object",
  properties: {
    full_name: str,
    headline: { type: "string", description: "One-line professional headline, max 80 chars" },
    user_type: { type: "string", enum: ["student", "professional"] },
    current_level: { type: "string", description: 'e.g. "3rd year BS Computer Science" or "Mid-level backend engineer, 4 yrs"' },
    education: { type: "string", description: "Highest/current education, one line" },
    location: { type: "string", description: "City, Country if present, else empty" },
    country: { type: "string" },
    summary: { type: "string", description: "2-3 sentence profile summary in second person" },
    skills: {
      ...strArr,
      description:
        "All concrete technical and domain skills evidenced across the entire resume (skills section, projects, experience, education, certifications), lowercase, max 25",
    },
    interests: {
      ...strArr,
      description: "Genuine fields/domains clearly evidenced in the resume (not assumptions), lowercase, max 10",
    },
    experience: {
      type: "array",
      items: {
        type: "object",
        properties: { title: str, organization: str, period: str, summary: str },
        required: ["title", "organization"],
      },
    },
    suggested_categories: {
      type: "array",
      items: { type: "string", enum: [...CATEGORIES] },
      description:
        "Most relevant opportunity categories for this person (students: internships, scholarships, courses, hackathons, competitions; professionals: jobs, courses, research)",
    },
    strengths: { ...strArr, description: "3 short strengths" },
    gaps: { ...strArr, description: "3 short, actionable skill gaps for their goals" },
  },
  required: [
    "full_name", "headline", "user_type", "current_level", "education", "location", "country",
    "summary", "skills", "interests", "experience", "suggested_categories", "strengths", "gaps",
  ],
};

export async function analyzeResume(
  text: string,
  hints?: { goals?: string | null; interests?: string[] },
): Promise<ResumeAnalysis> {
  const parts: Part[] = [{ text: `RESUME TEXT:\n${text.slice(0, 60_000)}` }];
  if (hints?.goals || hints?.interests?.length) {
    parts.push({ text: `User-stated goals: ${hints.goals ?? "-"}\nUser-stated interests: ${hints.interests?.join(", ") ?? "-"}` });
  }
  parts.push({ text: "Extract the structured profile from this resume." });

  return generateJSON<ResumeAnalysis>(
    parts,
    RESUME_SCHEMA,
    [
      "You are an expert CV analyst for an opportunity-matching platform.",
      "Analyze the entire resume—including profile summaries, projects, experience, education, and certifications—to extract all concrete skills and genuine interests backed by clear evidence, not assumptions.",
      "Extract only supported facts; never invent or hallucinate employers, dates, degrees, or other information.",
      'Choose "suggested_categories" based on what best fits the person (students: internships, scholarships, courses, hackathons, competitions; professionals: jobs, courses, research).',
      "Use empty strings or empty arrays for unknown or missing fields and return only the required structured JSON.",
      'If the document is not a resume, return empty strings/arrays for all other fields and set "headline" to "Not a resume".',
    ].join(" "),
  );
}

export type Insight = { fit_summary: string; strengths: string[]; gaps: string[]; tips: string[] };

const INSIGHT_SCHEMA = {
  type: "object",
  properties: {
    fit_summary: { type: "string", description: "2 sentences on how well this fits, addressed to the user" },
    strengths: { ...strArr, description: "Up to 3 things in their profile that make them a good fit" },
    gaps: { ...strArr, description: "Up to 3 gaps vs. this opportunity" },
    tips: { ...strArr, description: "3 concrete next steps to apply or stand out" },
  },
  required: ["fit_summary", "strengths", "gaps", "tips"],
};

export async function generateInsight(profile: Profile, opp: Opportunity): Promise<Insight> {
  const p = {
    type: profile.user_type,
    level: profile.current_level,
    education: profile.education,
    goals: profile.goals,
    skills: profile.skills,
    interests: profile.interests,
    experience: profile.experience,
    location: profile.location,
  };
  const o = {
    category: opp.category,
    title: opp.title,
    organization: opp.organization,
    location: opp.location,
    remote: opp.is_remote,
    reward: opp.reward,
    tags: opp.tags,
    description: opp.description?.slice(0, 2000),
  };
  return generateJSON<Insight>(
    [{ text: `PROFILE:\n${JSON.stringify(p)}\n\nOPPORTUNITY:\n${JSON.stringify(o)}` }],
    INSIGHT_SCHEMA,
    "You are a concise, honest career coach. Base everything on the given profile and opportunity. No fluff, no emojis.",
  );
}
