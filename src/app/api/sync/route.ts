import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { refreshAllUsers, syncOpportunities } from "@/lib/sync";

export const maxDuration = 300;

/**
 * Pulls all opportunity sources, then recomputes matches + notifications for every user.
 * Called by Vercel Cron (Authorization: Bearer $CRON_SECRET) or manually:
 *   curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/sync
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const admin = createAdminClient();
  const started = Date.now();
  const sync = await syncOpportunities(admin);
  const refresh = await refreshAllUsers(admin);
  return NextResponse.json({ ok: true, ms: Date.now() - started, ...sync, ...refresh });
}
