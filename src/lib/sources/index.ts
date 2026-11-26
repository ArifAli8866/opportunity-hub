import type { OpportunityInput } from "../types";
import { fetchArbeitnow } from "./arbeitnow";
import { fetchClist, fetchCodeforces, fetchKaggle } from "./contests";
import { getCurated } from "./curated";
import { fetchDevpost } from "./devpost";
import { fetchGdgPakistan } from "./gdg";
import { fetchMlh } from "./mlh";
import { fetchMicrosoftLearn } from "./mslearn";
import { fetchRemotive } from "./remotive";
import { fetchUnstop } from "./unstop";

/*
 * Every source the daily sync pulls, and how. Each one was checked against the site's
 * robots.txt / terms (see docs in each file). Sites whose terms forbid scraping
 * (LeetCode, CodeChef, Coursera, LinkedIn, Rozee.pk, ...) are never fetched; LeetCode,
 * CodeChef and AtCoder contest times come from the official CLIST API instead.
 *
 * Add a platform by writing a fetcher (use ./polite for anything that is not a documented
 * official API) and registering it here.
 */
export const SOURCES: Record<string, () => Promise<OpportunityInput[]>> = {
  remotive: fetchRemotive, // official public jobs API
  arbeitnow: () => fetchArbeitnow(4), // official public jobs API (4 pages, 1s pause)
  devpost: () => fetchDevpost(), // allowed by robots; global + Pakistan in-person
  mlh: fetchMlh, // allowed by robots; university hackathons
  gdg: fetchGdgPakistan, // allowed by robots (Crawl-delay 2); PK city + campus chapters
  unstop: fetchUnstop, // robots allows /api/public/*; strict Pakistan / open-to-all filter
  codeforces: fetchCodeforces, // official API
  clist: fetchClist, // official API (key): LeetCode, CodeChef, AtCoder
  kaggle: fetchKaggle, // official API (key)
  mslearn: fetchMicrosoftLearn, // official API
  curated: async () => getCurated(), // hand-checked MANUAL sources
};

/**
 * Refresh tiers (scheduled by .github/workflows/sync.yml):
 *  - fast, every 6 h:  listings with close deadlines or frequent changes (hackathons, contests, jobs)
 *  - slow, every 12 h: sources that change slowly or are heavy to crawl (GDG chapters, MLH season,
 *                      course catalogue, curated programmes)
 * "all" runs both (the once-a-day Vercel cron uses it as a fallback).
 */
export const TIERS = {
  fast: ["devpost", "unstop", "codeforces", "clist", "kaggle", "remotive", "arbeitnow"],
  slow: ["gdg", "mlh", "mslearn", "curated"],
} as const satisfies Record<string, readonly (keyof typeof SOURCES)[]>;

export type Tier = keyof typeof TIERS | "all";

export function isTier(v: string | null): v is Tier {
  return v === "all" || (v != null && v in TIERS);
}

function sourcesFor(tier: Tier, onlySources?: string[]): [string, () => Promise<OpportunityInput[]>][] {
  if (onlySources?.length) {
    const allowed = new Set(onlySources);
    return Object.entries(SOURCES).filter(([name]) => allowed.has(name));
  }
  const names: readonly string[] = tier === "all" ? Object.keys(SOURCES) : TIERS[tier];
  return Object.entries(SOURCES).filter(([name]) => names.includes(name));
}

/** Per-source time budget, so one slow site cannot stall the whole sync (route limit is 300 s). */
const SOURCE_TIMEOUT_MS = 200_000;

function withTimeout<T>(p: Promise<T>, ms: number, name: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([
    p,
    new Promise<T>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${name}: timed out after ${ms / 1000}s`)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

export type SourceResult = { source: string; ok: boolean; count: number; error?: string };

export async function fetchAllSources(
  tier: Tier = "all",
  onlySources?: string[],
): Promise<{ items: OpportunityInput[]; results: SourceResult[] }> {
  const entries = sourcesFor(tier, onlySources);
  const settled = await Promise.allSettled(entries.map(([name, fn]) => withTimeout(fn(), SOURCE_TIMEOUT_MS, name)));
  const items: OpportunityInput[] = [];
  const results: SourceResult[] = settled.map((r, i) => {
    const source = entries[i]![0];
    if (r.status === "fulfilled") {
      items.push(...r.value);
      return { source, ok: true, count: r.value.length };
    }
    return { source, ok: false, count: 0, error: String(r.reason?.message ?? r.reason) };
  });
  return { items, results };
}
