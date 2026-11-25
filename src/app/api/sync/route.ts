import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isTier } from "@/lib/sources";
import { backfillLegacyDescriptions, refreshAllUsers, syncOpportunities } from "@/lib/sync";

export const maxDuration = 300;

/**
 * Diff-only incremental opportunity sync + user match refresh.
 *
 * Normal sync (never overwrites or re-enriches existing rows):
 *   GET /api/sync?tier=fast|slow|all
 *   Optional: &prune=immediate  (prune missing portal rows right away instead of 7h/30h grace window)
 *
 * One-time legacy plain-text -> structured JSON backfill (never re-runs on Gemini-enriched rows):
 *   GET /api/sync?backfill_only=true&limit=50
 *   Optional: &include_fallback=true  (re-run Gemini on rows previously saved with rule_fallback)
 *
 * Called with Authorization: Bearer $CRON_SECRET:
 *   curl -H "Authorization: Bearer $CRON_SECRET" "http://localhost:3000/api/sync?tier=fast"
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sp = request.nextUrl.searchParams;
  const admin = createAdminClient();
  const started = Date.now();

  const backfillOnly = sp.get("backfill_only") === "true";
  const includeFallback = sp.get("include_fallback") === "true";
  const skipRefresh = sp.get("skip_refresh") === "true";
  const limitRaw = Number(sp.get("limit") ?? "40");
  const backfillLimit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(1000, Math.floor(limitRaw)) : 40;
  const batchSizeRaw = Number(sp.get("batch_size") ?? "10");
  const batchSize = Number.isFinite(batchSizeRaw) && batchSizeRaw > 0 ? Math.min(20, Math.floor(batchSizeRaw)) : 10;

  if (backfillOnly) {
    const backfill = await backfillLegacyDescriptions(admin, { limit: backfillLimit, batchSize, includeFallback });
    const refresh = skipRefresh ? { users: 0, skippedRefresh: true } : await refreshAllUsers(admin);
    return NextResponse.json({ ok: true, mode: "backfill_only", ms: Date.now() - started, backfill, ...refresh });
  }

  const tierParam = sp.get("tier") ?? "all";
  if (!isTier(tierParam)) {
    return NextResponse.json({ error: "tier must be fast, slow or all" }, { status: 400 });
  }
  const pruneParam = sp.get("prune") === "immediate" ? "immediate" : "window";
  const backfill = sp.get("backfill") === "true";
  const sourcesParam = sp
    .get("sources")
    ?.split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  const sync = await syncOpportunities(admin, {
    tier: tierParam,
    sources: sourcesParam?.length ? sourcesParam : undefined,
    pruneMode: pruneParam,
    batchSize,
    backfill,
    backfillLimit,
    includeFallback,
  });
  const refresh = await refreshAllUsers(admin);
  return NextResponse.json({ ok: true, ms: Date.now() - started, ...sync, ...refresh });
}
