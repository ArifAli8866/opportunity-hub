import type { OpportunityInput } from "../types";
import { fetchArbeitnow } from "./arbeitnow";
import { fetchCodeChef, fetchCodeforces, fetchLeetCode } from "./contests";
import { fetchCoursera } from "./coursera";
import { getCurated } from "./curated";
import { fetchDevpost } from "./devpost";
import { fetchRemotive } from "./remotive";

/** Add a new platform by writing a fetcher and registering it here. */
export const SOURCES: Record<string, () => Promise<OpportunityInput[]>> = {
  remotive: fetchRemotive,
  arbeitnow: () => fetchArbeitnow(2),
  devpost: () => fetchDevpost(),
  codeforces: fetchCodeforces,
  leetcode: fetchLeetCode,
  codechef: fetchCodeChef,
  coursera: () => fetchCoursera(),
  curated: async () => getCurated(),
};

export type SourceResult = { source: string; ok: boolean; count: number; error?: string };

export async function fetchAllSources(): Promise<{ items: OpportunityInput[]; results: SourceResult[] }> {
  const entries = Object.entries(SOURCES);
  const settled = await Promise.allSettled(entries.map(([, fn]) => fn()));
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
