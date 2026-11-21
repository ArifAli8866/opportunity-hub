import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isTier } from "@/lib/sources";
import { refreshAllUsers, syncOpportunities } from "@/lib/sync";

export const maxDuration = 300;

/**
 * Pulls opportunity sources, then recomputes matches + notifications for every user.
 * ?tier=fast (every 6 h) | slow (every 12 h) | all (default; the daily Vercel cron fallback).
 * Schedules live in .github/workflows/sync.yml. Called with Authorization: Bearer $CRON_SECRET:
 *   curl -H "Authorization: Bearer $CRON_SECRET" "http://localhost:3000/api/sync?tier=fast"
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const tierParam = request.nextUrl.searchParams.get("tier") ?? "all";
  if (!isTier(tierParam)) {
    return NextResponse.json({ error: "tier must be fast, slow or all" }, { status: 400 });
  }
  const admin = createAdminClient();
  const started = Date.now();
  const sync = await syncOpportunities(admin, tierParam);
  const refresh = await refreshAllUsers(admin);
  return NextResponse.json({ ok: true, ms: Date.now() - started, ...sync, ...refresh });
}
