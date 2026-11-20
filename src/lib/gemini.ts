import "server-only";
import { GoogleGenAI } from "@google/genai";
import { CATEGORIES, type Opportunity, type Profile, type ResumeAnalysis } from "./types";

// Fast, generally-available models first; newer "flash" models are often overloaded (503) or slow.
// Each attempt gets its own time limit so one hung model can't eat the whole request.
const MODELS = [
  process.env.GEMINI_MODEL,
  "gemini-3.1-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.5-flash",
  "gemini-flash-latest",
].filter(
  (m, i, a): m is string => !!m && a.indexOf(m) === i,
);

const PER_MODEL_MS = 35_000;
const TOTAL_BUDGET_MS = 100_000;

function client() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  return new GoogleGenAI({ apiKey });
}

type Part = { text: string } | { inlineData: { mimeType: string; data: string } };

async function generateJSON<T>(parts: Part[], schema: object, system: string): Promise<T> {
  const ai = client();
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  let lastErr: unknown;
  for (const model of MODELS) {
    const remaining = deadline - Date.now();
    if (remaining < 3_000) break;
    try {
      const res = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts }],
        config: {
          systemInstruction: system,
          responseMimeType: "application/json",
          responseJsonSchema: schema,
          temperature: 0.2,
          abortSignal: AbortSignal.timeout(Math.min(PER_MODEL_MS, remaining)),
        },
      });
      if (!res.text) throw new Error("Empty response from Gemini");
      return JSON.parse(res.text) as T;
    } catch (err) {
      lastErr = err;
      console.warn(`gemini ${model} failed:`, String(err).slice(0, 200));
      // Fall through to the next model when this one is missing, busy, rate-limited or too slow.
      if (!/not found|404|no longer available|not supported|unavailable|high demand|overloaded|503|429|quota|exhausted|abort|timeout|timed out|empty response|json/i.test(String(err))) throw err;
    }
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
    skills: { ...strArr, description: "Concrete technical and domain skills, lowercase, max 25" },
    interests: { ...strArr, description: "Fields/domains the person is drawn to, lowercase, max 10" },
    experience: {
      type: "array",
      items: {
        type: "object",
        properties: { title: str, organization: str, period: str, summary: str },
        required: ["title", "organization"],
      },
    },
    suggested_categories: { type: "array", items: { type: "string", enum: [...CATEGORIES] } },
    strengths: { ...strArr, description: "3 short strengths" },
    gaps: { ...strArr, description: "3 short, actionable skill gaps for their goals" },
  },
  required: [
    "full_name", "headline", "user_type", "current_level", "education", "location", "country",
    "summary", "skills", "interests", "experience", "suggested_categories", "strengths", "gaps",
  ],
};

export async function analyzeResume(
  input: { file: { mimeType: string; base64: string } } | { text: string },
  hints?: { goals?: string | null; interests?: string[] },
): Promise<ResumeAnalysis> {
  const parts: Part[] = [];
  if ("file" in input) parts.push({ inlineData: { mimeType: input.file.mimeType, data: input.file.base64 } });
  else parts.push({ text: `RESUME TEXT:\n${input.text.slice(0, 60_000)}` });
  if (hints?.goals || hints?.interests?.length) {
    parts.push({ text: `User-stated goals: ${hints.goals ?? "-"}\nUser-stated interests: ${hints.interests?.join(", ") ?? "-"}` });
  }
  parts.push({ text: "Extract the structured profile from this resume." });

  return generateJSON<ResumeAnalysis>(
    parts,
    RESUME_SCHEMA,
    `You are a careful career analyst for an opportunity-matching platform. Extract only facts present in the resume; use empty strings or empty arrays for missing fields. Never invent employers, dates or degrees. "suggested_categories" must reflect what would help this person most (students: internships, scholarships, courses, hackathons; professionals: jobs, courses, research). If the document is not a resume, return empty fields with headline "Not a resume".`,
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
