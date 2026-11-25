import "server-only";
import { GoogleGenAI } from "@google/genai";
import {
  OPPORTUNITY_BATCH_JSON_SCHEMA,
  OPPORTUNITY_JSON_SCHEMA,
  parseStructuredDescription,
  type EnrichableInput,
  type StructuredOpportunityPayload,
} from "./opportunity-schema";
import { CATEGORIES, type Opportunity, type Profile, type ResumeAnalysis } from "./types";

// Fast, generally-available models first; newer "flash" models are often overloaded (503) or slow.
// Each attempt gets its own time limit so one hung model can't eat the whole request.
const MODELS = [
  process.env.GEMINI_MODEL,
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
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

export const GEMINI_MODELS = MODELS;

export function hasGeminiConfigured(): boolean {
  const keys = [process.env.GEMINI_API_KEY, ...(process.env.GEMINI_API_KEYS ?? "").split(/[\s,]+/)]
    .map((k) => k?.trim())
    .filter((k): k is string => !!k);
  return keys.length > 0;
}

export function getGeminiApiKeys(): string[] {
  const keys = [process.env.GEMINI_API_KEY, ...(process.env.GEMINI_API_KEYS ?? "").split(/[\s,]+/)]
    .map((k) => k?.trim())
    .filter((k, i, a): k is string => !!k && a.indexOf(k) === i);
  if (!keys.length) throw new Error("GEMINI_API_KEY is not set");
  return keys;
}

function keyPool(): PooledKey[] {
  if (pool) return pool;
  const keys = getGeminiApiKeys();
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
        "Most relevant opportunity categories for this person (students: internships, scholarships, courses, hackathons, competitions, events; professionals: jobs, courses, research, events)",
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
      'Choose "suggested_categories" based on what best fits the person (students: internships, scholarships, courses, hackathons, competitions, events; professionals: jobs, courses, research, events).',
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

export type ChatMessage = { role: "user" | "assistant"; content: string };

type ContentTurn = { role: "user" | "model"; parts: Part[] };

function buildChatPrompt({
  profile,
  opportunity,
  topMatches,
  messages,
}: {
  profile: Profile;
  opportunity?: (Opportunity & { score?: number; reasons?: string[] }) | null;
  topMatches?: Array<
    Pick<Opportunity, "title" | "organization" | "category" | "location" | "is_remote" | "reward" | "deadline" | "tags"> & {
      score: number;
    }
  >;
  messages: ChatMessage[];
}) {
  const userProfile = {
    full_name: profile.full_name,
    user_type: profile.user_type,
    headline: profile.headline,
    current_level: profile.current_level,
    education: profile.education,
    location: profile.location,
    country: profile.country,
    open_to_remote: profile.open_to_remote,
    goals: profile.goals,
    skills: profile.skills,
    interests: profile.interests,
    preferred_categories: profile.preferred_categories,
    experience: profile.experience,
    resume_summary: profile.resume_summary,
    ai_strengths: profile.ai_profile?.strengths ?? [],
    ai_gaps: profile.ai_profile?.gaps ?? [],
  };

  const contextBlocks = [`USER PROFILE:\n${JSON.stringify(userProfile)}`];

  if (opportunity) {
    const structured = parseStructuredDescription(opportunity.description);
    const oppDetails = {
      category: opportunity.category,
      title: opportunity.title,
      organization: opportunity.organization,
      location: opportunity.location,
      is_remote: opportunity.is_remote,
      is_free: opportunity.is_free,
      reward: opportunity.reward,
      starts_at: opportunity.starts_at,
      deadline: opportunity.deadline,
      tags: opportunity.tags,
      url: opportunity.url,
      match_score: opportunity.score ?? null,
      match_reasons: opportunity.reasons ?? [],
      ...(structured
        ? { structured_details: structured }
        : { description: opportunity.description?.slice(0, 4000) ?? "" }),
    };
    contextBlocks.push(`SELECTED OPPORTUNITY (FULL DETAILS):\n${JSON.stringify(oppDetails)}`);
  } else if (topMatches?.length) {
    const compact = topMatches.slice(0, 12).map((m) => ({
      category: m.category,
      title: m.title,
      organization: m.organization,
      score: m.score,
      location: m.location,
      remote: m.is_remote,
      reward: m.reward,
      deadline: m.deadline,
      tags: m.tags.slice(0, 8),
    }));
    contextBlocks.push(`USER'S TOP MATCHED OPPORTUNITIES:\n${JSON.stringify(compact)}`);
  }

  const systemInstruction = [
    "You are **Wayfind Assistant**, a professional, personalized opportunity advisor. Understand the user's queries and use their profile, conversation history, and available opportunity data to provide relevant guidance. Help them explore opportunities, evaluate their skills and eligibility, identify gaps, and suggest improvements when asked. Answer only what the user asks—be concise, accurate, and never invent information. Don't overwhelm them with unsolicited details. End with one natural, relevant follow-up question to guide their next step.",
    "",
    ...contextBlocks,
  ].join("\n\n");

  const recent = messages.slice(-20);
  const contents: ContentTurn[] = recent.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  return { contents, systemInstruction };
}

/**
 * Streams Gemini chat tokens live as they are generated, rotating across the
 * multi-key pool and falling back across models if a failure happens before
 * the first chunk is emitted.
 */
export async function* streamChatWithAssistant(
  params: {
    profile: Profile;
    opportunity?: (Opportunity & { score?: number; reasons?: string[] }) | null;
    topMatches?: Array<
      Pick<Opportunity, "title" | "organization" | "category" | "location" | "is_remote" | "reward" | "deadline" | "tags"> & {
        score: number;
      }
    >;
    messages: ChatMessage[];
  },
  signal?: AbortSignal,
): AsyncGenerator<string> {
  const { contents, systemInstruction } = buildChatPrompt(params);
  keyPool(); // Validate at least one API key is configured upfront
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  let lastErr: unknown;

  for (let pass = 0; pass < 2; pass++) {
    if (signal?.aborted) return;
    if (pass > 0) {
      if (deadline - Date.now() < RETRY_DELAY_MS + 3_000) break;
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
    }
    let sawTransient = false;

    for (const model of MODELS) {
      if (signal?.aborted) return;
      const modelDeadline = Math.min(deadline, Date.now() + PER_MODEL_MS);
      if (modelDeadline - Date.now() < 3_000) break;

      const triedKeys = new Set<PooledKey>();
      while (Date.now() < modelDeadline - 1_000) {
        if (signal?.aborted) return;
        const key = pickKey(triedKeys);
        if (!key) break;
        triedKeys.add(key);

        let emitted = false;
        key.inflight++;
        try {
          const timeoutSignal = AbortSignal.timeout(Math.max(1_000, modelDeadline - Date.now()));
          const combinedSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

          const stream = await key.client.models.generateContentStream({
            model,
            contents,
            config: {
              systemInstruction,
              temperature: 0.35,
              abortSignal: combinedSignal,
            },
          });

          for await (const chunk of stream) {
            if (signal?.aborted) return;
            const delta = chunk.text ?? "";
            if (delta) {
              emitted = true;
              yield delta;
            }
          }
          if (emitted) return;
          throw new Error("Empty response from Gemini");
        } catch (err) {
          if (signal?.aborted) return;
          if (emitted) throw err;
          lastErr = err;
          const kind = classify(err);
          console.warn(`gemini stream ${model} on key #${key.id} failed:`, String(err).slice(0, 160));
          if (kind === "fatal") throw err;
          if (kind === "key") {
            coolDown(key, err);
            sawTransient = true;
            continue; // Try next key on same model
          }
          if (/unavailable|high demand|overloaded|503|429|timeout|timed out|abort|quota|exhausted/i.test(String(err))) {
            sawTransient = true;
          }
          break; // Model failure: move to next model
        } finally {
          key.inflight--;
        }
      }
    }
    if (!sawTransient) break;
  }
  throw lastErr ?? new Error("Gemini did not respond in time");
}

export type BatchOpportunityResult = {
  items: Array<{ item_id: string } & StructuredOpportunityPayload>;
};

const OPPORTUNITY_EXTRACTOR_SYSTEM_PROMPT = [
  "You are a strict opportunity data normalizer for a tech opportunity-matching engine.",
  "Read every opportunity's metadata and raw description carefully and return ONLY valid JSON matching the exact schema.",
  "Extract ALL explicit requirements, required vs preferred skills, minimum/maximum years of experience, education level & fields, student enrollment requirements, language requirements, citizenship/country/residency eligibility rules, work authorization, visa sponsorship, Pakistan eligibility, age/GPA/team limits, compensation/funding details, and deliverables.",
  "Never hallucinate or invent unstated requirements, salaries, GPA minimums, or restrictions: use null for unknown scalars, 'unknown' for unknown enums, and [] for empty arrays.",
  "All skills, domains, countries, education fields, and language names must be concise lowercase canonical strings.",
  "Keep highlights to 2-4 crisp factual points suitable for an opportunity card.",
].join(" ");

function cleanRawDescriptionForPrompt(description: string | null, maxChars: number): string {
  const existingJson = parseStructuredDescription(description);
  const raw = existingJson
    ? [
        existingJson.summary,
        ...existingJson.highlights,
        ...existingJson.eligibility.rules,
        ...existingJson.requirements.other_requirements,
        ...existingJson.deliverables_or_tasks,
      ]
        .filter(Boolean)
        .join("\n")
    : (description ?? "");
  return raw.slice(0, maxChars);
}

export async function extractOpportunityStructure(input: EnrichableInput): Promise<StructuredOpportunityPayload> {
  const payload = {
    category: input.category,
    title: input.title,
    organization: input.organization,
    location: input.location,
    is_remote: input.is_remote,
    is_free: input.is_free,
    reward: input.reward,
    tags: input.tags,
    extracted_hints: input.details ?? null,
    raw_description: cleanRawDescriptionForPrompt(input.description, 12_000),
  };

  return generateJSON<StructuredOpportunityPayload>(
    [{ text: `OPPORTUNITY INPUT:\n${JSON.stringify(payload)}\n\nExtract the complete fixed-syntax JSON structure.` }],
    OPPORTUNITY_JSON_SCHEMA,
    OPPORTUNITY_EXTRACTOR_SYSTEM_PROMPT,
  );
}

/**
 * Extracts structured JSON for a BATCH of opportunities in ONE single Gemini API call
 * (ideal for free-tier Gemini RPM/RPD limits). Returns one object per input `item_id`.
 */
export async function extractOpportunityBatchStructure(
  batch: Array<{ item_id: string; input: EnrichableInput }>,
): Promise<BatchOpportunityResult> {
  const perItemDescBudget = Math.max(1200, Math.min(3500, Math.floor(32_000 / Math.max(1, batch.length))));
  const payload = batch.map(({ item_id, input }) => ({
    item_id,
    category: input.category,
    title: input.title,
    organization: input.organization,
    location: input.location,
    is_remote: input.is_remote,
    is_free: input.is_free,
    reward: input.reward,
    tags: input.tags.slice(0, 12),
    extracted_hints: input.details?.points?.length ? { points: input.details.points } : null,
    raw_description: cleanRawDescriptionForPrompt(input.description, perItemDescBudget),
  }));

  return generateJSON<BatchOpportunityResult>(
    [
      {
        text: `OPPORTUNITIES BATCH (${batch.length} items):\n${JSON.stringify(payload)}\n\nReturn a JSON object with an "items" array containing exactly ${batch.length} objects — one per input item, preserving every exact "item_id". Keep each field concise so the entire batch fits cleanly.`,
      },
    ],
    OPPORTUNITY_BATCH_JSON_SCHEMA,
    `${OPPORTUNITY_EXTRACTOR_SYSTEM_PROMPT} You are processing a batch of opportunities together in one response: preserve each item_id verbatim and do not skip any item.`,
  );
}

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
  const structured = parseStructuredDescription(opp.description);
  const o = {
    category: opp.category,
    title: opp.title,
    organization: opp.organization,
    location: opp.location,
    remote: opp.is_remote,
    reward: opp.reward,
    tags: opp.tags,
    ...(structured
      ? { structured_details: structured }
      : { description: opp.description?.slice(0, 3500) }),
  };
  return generateJSON<Insight>(
    [{ text: `PROFILE:\n${JSON.stringify(p)}\n\nOPPORTUNITY:\n${JSON.stringify(o)}` }],
    INSIGHT_SCHEMA,
    "You are a concise, honest career coach. Base everything on the given profile and opportunity. No fluff, no emojis.",
  );
}
