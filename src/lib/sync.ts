import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAllowedCategories } from "./categories";
import { buildMatcher, type MatchableOpportunity } from "./matching";
import { DEFAULT_GEMINI_BATCH_SIZE, enrichOpportunityBatch } from "./opportunity-enrich";
import { parseStructuredDescription } from "./opportunity-schema";
import { fetchAllSources, SOURCES, TIERS, type Tier } from "./sources";
import { verifiedCategory } from "./source-categories";
import { isTechRole } from "./tech";
import type { Category, Opportunity, OpportunityInput, Profile } from "./types";

const MATCH_MIN = 35;
/** Sources whose every listing is a job; their titles must be tech roles. */
const JOB_BOARDS = new Set(["arbeitnow", "remotive"]);
const NOTIFY_MIN = 70;
const MAX_MATCHES = 300;

type ExistingOpportunityMeta = {
  id: string;
  source: string;
  external_id: string;
  description: string | null;
  updated_at: string | null;
};

async function loadExistingBySource(
  admin: SupabaseClient,
  sourceNames: string[],
): Promise<Map<string, ExistingOpportunityMeta>> {
  const map = new Map<string, ExistingOpportunityMeta>();
  if (!sourceNames.length) return map;

  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin
      .from("opportunities")
      .select("id, source, external_id, description, updated_at")
      .in("source", sourceNames)
      .range(from, from + 999);
    if (error) throw new Error(`Failed to load existing opportunities: ${error.message}`);
    const rows = (data ?? []) as ExistingOpportunityMeta[];
    for (const row of rows) {
      map.set(`${row.source}:${row.external_id}`, row);
    }
    if (rows.length < 1000) break;
  }
  return map;
}

export type SyncOptions = {
  tier?: Tier;
  /** Optional explicit subset of source names (e.g. ["curated", "remotive"]). */
  sources?: string[];
  /**
   * "window" (default): deletes listings absent for 7h (fast) / 30h (slow) to stay resilient to transient outages.
   * "immediate": deletes listings missing from a successful source scrape immediately.
   */
  pruneMode?: "window" | "immediate";
  /** Number of new opportunities bundled into each single Gemini batch API request (default 10, max 20). */
  batchSize?: number;
  /** Optional one-time backfill of legacy plain-text descriptions already in DB. */
  backfill?: boolean;
  /** Max rows to backfill per request when `backfill` is true (default 40). */
  backfillLimit?: number;
  /** When backfilling, also re-run Gemini on previous `rule_fallback` rows. */
  includeFallback?: boolean;
};

/**
 * Incremental, diff-only opportunity sync:
 *  - Existing opportunities already in the DB are NEVER overwritten or re-sent to Gemini;
 *    we only touch `updated_at` so portal-removal tracking knows they are still active.
 *  - Brand-new opportunities ONLY are passed through Gemini (fixed-syntax structured JSON
 *    requirements & eligibility rules) and inserted into `opportunities.description`.
 *  - Opportunities removed from their source portal or past deadline/ends_at are deleted.
 */
export async function syncOpportunities(admin: SupabaseClient, tierOrOpts: Tier | SyncOptions = "all") {
  const opts: SyncOptions = typeof tierOrOpts === "string" ? { tier: tierOrOpts } : tierOrOpts;
  const tier: Tier = opts.tier ?? "all";
  const pruneMode = opts.pruneMode ?? "window";

  const { data: run } = await admin.from("sync_runs").insert({}).select("id").single();
  const { items, results } = await fetchAllSources(tier, opts.sources);

  // Check each listing's category against what its source may publish (see source-categories.ts).
  const fixed: string[] = [];
  const checked = items.flatMap((i) => {
    if (JOB_BOARDS.has(i.source) && !isTechRole(i.title)) return [];
    const category = verifiedCategory(i.source, i.category);
    if (category !== i.category) fixed.push(`${i.source}:${i.external_id} ${i.category} -> ${category ?? "dropped"}`);
    return category ? [{ ...i, category }] : [];
  });
  if (fixed.length) console.warn(`sync: corrected ${fixed.length} categories`, fixed.slice(0, 20));

  // De-duplicate within the newly fetched batch.
  const dedupedBatch = [...new Map(checked.map((i) => [`${i.source}:${i.external_id}`, i])).values()];
  const fetchedSources = results.map((r) => r.source);

  // Load existing rows so we NEVER overwrite or re-enrich already stored opportunities.
  const existingMap = await loadExistingBySource(admin, fetchedSources);

  const seenExistingIds: string[] = [];
  const fetchedKeysBySource = new Map<string, Set<string>>();
  const brandNewItems: OpportunityInput[] = [];
  const nowIso = new Date().toISOString();

  for (const item of dedupedBatch) {
    const key = `${item.source}:${item.external_id}`;
    if (!fetchedKeysBySource.has(item.source)) fetchedKeysBySource.set(item.source, new Set());
    fetchedKeysBySource.get(item.source)!.add(item.external_id);

    const existing = existingMap.get(key);
    if (existing) {
      // Already in DB: DO NOT replace description or call Gemini again!
      seenExistingIds.push(existing.id);
    } else {
      // Never spend a Gemini call on a listing whose deadline or end date already passed.
      if ((item.deadline && item.deadline < nowIso) || (item.ends_at && item.ends_at < nowIso)) {
        continue;
      }
      brandNewItems.push(item);
    }
  }

  // 1) Touch `updated_at` ONLY on existing live opportunities (never touching `description` or other fields).
  const seenExistingSet = new Set(seenExistingIds);
  for (let i = 0; i < seenExistingIds.length; i += 200) {
    const chunk = seenExistingIds.slice(i, i + 200);
    const { error } = await admin.from("opportunities").update({ updated_at: nowIso }).in("id", chunk);
    if (error) console.warn("sync: heartbeat updated_at failed:", error.message);
  }

  // 2) Enrich ONLY brand-new opportunities in multi-item Gemini batches (10 items per Gemini call)
  //    and persist each completed batch directly to the DB so progress is never lost on quota limits.
  const batchSize = Math.max(1, Math.min(opts.batchSize ?? DEFAULT_GEMINI_BATCH_SIZE, 20));
  let newInserted = 0;

  const batchSummary = await enrichOpportunityBatch(brandNewItems, {
    batchSize,
    budgetMs: 170_000,
    onBatchComplete: async (batchResults) => {
      const rows = batchResults.map(({ item, enriched }) => {
        const rest = { ...item };
        delete rest.details;
        return {
          ...rest,
          tags: enriched.enrichedTags,
          description: enriched.descriptionJson,
          ends_at: item.ends_at ?? null,
        };
      });
      if (!rows.length) return;
      // ignoreDuplicates: true guarantees we NEVER overwrite an existing opportunity even on race conditions.
      const { error } = await admin
        .from("opportunities")
        .upsert(rows, { onConflict: "source,external_id", ignoreDuplicates: true });
      if (error) throw new Error(`Insert new opportunities batch failed: ${error.message}`);
      newInserted += rows.length;
    },
  });

  // 3) Remove non-tech job-board rows saved earlier.
  let removedCount = 0;
  const { data: jobRows } = await admin.from("opportunities").select("id, title").in("source", [...JOB_BOARDS]);
  const nonTech = (jobRows ?? []).filter((r) => !isTechRole(r.title)).map((r) => r.id as string);
  for (let i = 0; i < nonTech.length; i += 200) {
    await admin.from("opportunities").delete().in("id", nonTech.slice(i, i + 200));
    removedCount += Math.min(200, nonTech.length - i);
  }

  // 4) Drop rows from discontinued sources and curated entries removed from getCurated().
  await admin.from("opportunities").delete().not("source", "in", `(${Object.keys(SOURCES).join(",")})`);
  const curatedOk = results.find((r) => r.source === "curated")?.ok;
  if (curatedOk) {
    const liveCurated = fetchedKeysBySource.get("curated") ?? new Set<string>();
    const staleCuratedIds = [...existingMap.values()]
      .filter((r) => r.source === "curated" && !liveCurated.has(r.external_id))
      .map((r) => r.id);
    for (let i = 0; i < staleCuratedIds.length; i += 200) {
      await admin.from("opportunities").delete().in("id", staleCuratedIds.slice(i, i + 200));
      removedCount += Math.min(200, staleCuratedIds.length - i);
    }
  }

  // 5) Drop listings removed from their portal (only for sources that succeeded this run).
  const now = Date.now();
  for (const r of results) {
    if (!r.ok || r.source === "curated") continue;
    if (pruneMode === "immediate") {
      const liveIds = fetchedKeysBySource.get(r.source) ?? new Set<string>();
      const missingIds = [...existingMap.values()]
        .filter((row) => row.source === r.source && !liveIds.has(row.external_id))
        .map((row) => row.id);
      for (let i = 0; i < missingIds.length; i += 200) {
        await admin.from("opportunities").delete().in("id", missingIds.slice(i, i + 200));
        removedCount += Math.min(200, missingIds.length - i);
      }
    } else {
      const windowH = (TIERS.slow as readonly string[]).includes(r.source) ? 30 : 7;
      const cutoffIso = new Date(now - windowH * 3_600_000).toISOString();
      const staleIds = [...existingMap.values()]
        .filter((row) => row.source === r.source && !seenExistingSet.has(row.id) && row.updated_at && row.updated_at < cutoffIso)
        .map((row) => row.id);
      if (staleIds.length) {
        for (let i = 0; i < staleIds.length; i += 200) {
          await admin.from("opportunities").delete().in("id", staleIds.slice(i, i + 200));
          removedCount += Math.min(200, staleIds.length - i);
        }
      }
      // Also catch rows older than the window that weren't in existingMap for any reason.
      await admin.from("opportunities").delete().eq("source", r.source).lt("updated_at", cutoffIso);
    }
  }

  // 6) Drop expired listings (deadline or ends_at passed > 3 days ago, or feed jobs older than 60 days).
  const expiredCutoff = new Date(now - 3 * 86_400_000).toISOString();
  await admin.from("opportunities").delete().lt("deadline", expiredCutoff);
  await admin.from("opportunities").delete().lt("ends_at", expiredCutoff);
  await admin
    .from("opportunities")
    .delete()
    .in("source", ["remotive", "arbeitnow"])
    .lt("posted_at", new Date(now - 60 * 86_400_000).toISOString());

  // 7) Optional one-time backfill for legacy plain-text rows already in DB (never re-runs on Gemini JSON rows).
  let backfillStats = {
    scanned: 0,
    updated: 0,
    batchSize,
    totalBatches: 0,
    geminiApiCalls: 0,
    geminiEnriched: 0,
    fallbackEnriched: 0,
    quotaStopped: false,
  };
  if (opts.backfill) {
    backfillStats = await backfillLegacyDescriptions(admin, {
      limit: opts.backfillLimit ?? 40,
      batchSize,
      includeFallback: opts.includeFallback ?? false,
    });
  }

  const summary = {
    tier,
    pruneMode,
    fetched: dedupedBatch.length,
    existingSkipped: seenExistingIds.length,
    newInserted,
    upserted: newInserted, // backward-compatible alias
    batchSize: batchSummary.batchSize,
    totalBatches: batchSummary.totalBatches,
    geminiApiCalls: batchSummary.geminiApiCalls,
    geminiBatchesSucceeded: batchSummary.geminiBatchesSucceeded,
    geminiEnriched: batchSummary.geminiEnriched,
    fallbackEnriched: batchSummary.fallbackEnriched,
    quotaStopped: batchSummary.quotaStopped,
    removedCount,
    backfill: backfillStats,
    results,
  };

  if (run) {
    await admin
      .from("sync_runs")
      .update({ finished_at: new Date().toISOString(), results: summary })
      .eq("id", run.id);
  }
  return summary;
}

/**
 * One-time helper to upgrade legacy plain-text rows in `opportunities.description`
 * into the fixed structured JSON format. Never touches rows already enriched by Gemini.
 */
export async function backfillLegacyDescriptions(
  admin: SupabaseClient,
  opts: { limit?: number; batchSize?: number; includeFallback?: boolean } = {},
) {
  const limit = Math.max(1, Math.min(opts.limit ?? 40, 1000));
  const batchSize = Math.max(1, Math.min(opts.batchSize ?? DEFAULT_GEMINI_BATCH_SIZE, 20));
  const includeFallback = opts.includeFallback ?? false;

  const candidates: Opportunity[] = [];
  for (let from = 0; candidates.length < limit; from += 500) {
    const { data, error } = await admin
      .from("opportunities")
      .select("*")
      .range(from, from + 499);
    if (error) throw error;
    const rows = (data ?? []) as Opportunity[];
    for (const row of rows) {
      const parsed = parseStructuredDescription(row.description);
      const needsUpgrade = !parsed || (includeFallback && parsed.enrichment_source !== "gemini");
      if (needsUpgrade) {
        candidates.push(row);
        if (candidates.length >= limit) break;
      }
    }
    if (rows.length < 500) break;
  }

  if (!candidates.length) {
    return {
      scanned: 0,
      updated: 0,
      batchSize,
      totalBatches: 0,
      geminiApiCalls: 0,
      geminiEnriched: 0,
      fallbackEnriched: 0,
      quotaStopped: false,
    };
  }

  let updated = 0;
  const batchSummary = await enrichOpportunityBatch(
    candidates.map((row) => ({
      id: row.id,
      category: row.category as Category,
      title: row.title,
      organization: row.organization,
      description: row.description,
      location: row.location,
      is_remote: row.is_remote,
      is_free: row.is_free,
      reward: row.reward,
      tags: row.tags ?? [],
    })),
    {
      batchSize,
      budgetMs: 165_000,
      onBatchComplete: async (batchResults) => {
        for (const { item, enriched } of batchResults) {
          const { error } = await admin
            .from("opportunities")
            .update({
              description: enriched.descriptionJson,
              tags: enriched.enrichedTags,
            })
            .eq("id", item.id);
          if (!error) updated++;
        }
      },
    },
  );

  return {
    scanned: candidates.length,
    updated,
    batchSize: batchSummary.batchSize,
    totalBatches: batchSummary.totalBatches,
    geminiApiCalls: batchSummary.geminiApiCalls,
    geminiEnriched: batchSummary.geminiEnriched,
    fallbackEnriched: batchSummary.fallbackEnriched,
    quotaStopped: batchSummary.quotaStopped,
  };
}

async function loadActiveOpportunities(admin: SupabaseClient): Promise<MatchableOpportunity[]> {
  const nowIso = new Date().toISOString();
  const all: MatchableOpportunity[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin
      .from("opportunities")
      .select("id, category, title, organization, description, tags, location, is_remote, is_free, reward, starts_at, ends_at, deadline, posted_at")
      .or(`deadline.is.null,deadline.gt.${nowIso}`)
      .or(`ends_at.is.null,ends_at.gt.${nowIso}`)
      .range(from, from + 999);
    if (error) throw error;
    all.push(...(data as MatchableOpportunity[]));
    if (!data || data.length < 1000) break;
  }
  return all;
}

/** Recompute stored matches for a user and create notifications for new strong matches. */
export async function refreshMatchesForUser(
  admin: SupabaseClient,
  profile: Profile,
  opportunities?: MatchableOpportunity[],
) {
  const allowed = new Set(getAllowedCategories(profile.preferred_categories));
  const opps = (opportunities ?? (await loadActiveOpportunities(admin))).filter((o) => allowed.has(o.category));
  const evaluate = buildMatcher(profile);

  const scored = opps
    .map((o) => ({ o, eval: evaluate(o) }))
    .filter((m) => m.eval.eligibility.status !== "ineligible" && m.eval.score >= MATCH_MIN)
    .sort((a, b) => b.eval.score - a.eval.score)
    .slice(0, MAX_MATCHES);

  await admin.from("user_matches").delete().eq("user_id", profile.id);
  if (scored.length) {
    const rows = scored.map((m) => ({
      user_id: profile.id,
      opportunity_id: m.o.id,
      score: m.eval.score,
      reasons: m.eval.reasons,
    }));
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await admin.from("user_matches").insert(rows.slice(i, i + 500));
      if (error) throw error;
    }
  }

  // Notify about the strongest strictly eligible matches (unique per user+opportunity, so no repeats).
  const notify = scored
    .filter((m) => m.eval.eligibility.status === "eligible" && m.eval.score >= NOTIFY_MIN)
    .slice(0, 12);
  if (notify.length) {
    await admin.from("notifications").upsert(
      notify.map((m) => ({
        user_id: profile.id,
        opportunity_id: m.o.id,
        type: "match",
        title: `${m.eval.score}% match: ${m.o.title}`,
        body: m.eval.reasons[0] ?? null,
      })),
      { onConflict: "user_id,opportunity_id,type", ignoreDuplicates: true },
    );
  }
  return { matches: scored.length, notified: notify.length };
}

export async function refreshAllUsers(admin: SupabaseClient) {
  const opps = await loadActiveOpportunities(admin);
  const { data: profiles, error } = await admin.from("profiles").select("*").eq("onboarded", true);
  if (error) throw error;
  let users = 0;
  for (const p of (profiles ?? []) as Profile[]) {
    await refreshMatchesForUser(admin, p, opps);
    users++;
  }
  return { users };
}
