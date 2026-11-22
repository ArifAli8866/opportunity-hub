import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildMatcher, type MatchableOpportunity } from "./matching";
import { fetchAllSources, SOURCES, TIERS, type Tier } from "./sources";
import { withFacts } from "./details";
import { verifiedCategory } from "./source-categories";
import { isTechRole } from "./tech";
import type { Profile } from "./types";

const MATCH_MIN = 35;
/** Sources whose every listing is a job; their titles must be tech roles. */
const JOB_BOARDS = new Set(["arbeitnow", "remotive"]);
const NOTIFY_MIN = 70;
const MAX_MATCHES = 300;

/** Pull the sources in a refresh tier and upsert into `opportunities`. Requires the service-role client. */
export async function syncOpportunities(admin: SupabaseClient, tier: Tier = "all") {
  const { data: run } = await admin.from("sync_runs").insert({}).select("id").single();
  const { items, results } = await fetchAllSources(tier);

  // Check each listing's category against what its source may publish (see source-categories.ts).
  const fixed: string[] = [];
  const checked = items.flatMap((i) => {
    // Tech only (fetchers already filter; this is the safety net for every job board).
    if (JOB_BOARDS.has(i.source) && !isTechRole(i.title)) return [];
    const category = verifiedCategory(i.source, i.category);
    if (category !== i.category) fixed.push(`${i.source}:${i.external_id} ${i.category} -> ${category ?? "dropped"}`);
    return category ? [{ ...i, category }] : [];
  });
  if (fixed.length) console.warn(`sync: corrected ${fixed.length} categories`, fixed.slice(0, 20));

  // de-duplicate within the batch
  // ends_at is optional per source; send an explicit null so every row has the same columns.
  const unique = [
    ...new Map(
      checked.map(({ details, ...i }) => [
        `${i.source}:${i.external_id}`,
        // The card points are stored as the first lines of the description (see details.ts).
        { ...i, description: withFacts(i.description, details?.points), ends_at: i.ends_at ?? null },
      ]),
    ).values(),
  ];
  let upserted = 0;
  for (let i = 0; i < unique.length; i += 500) {
    const chunk = unique.slice(i, i + 500);
    const { error } = await admin.from("opportunities").upsert(chunk, { onConflict: "source,external_id" });
    if (error) throw new Error(`Upsert failed: ${error.message}`);
    upserted += chunk.length;
  }

  // Tech only: remove job-board listings saved earlier that do not pass the tech check
  // (src/lib/tech.ts), so tightening the rule takes effect on the next run, not hours later.
  const { data: jobRows } = await admin.from("opportunities").select("id, title").in("source", [...JOB_BOARDS]);
  const nonTech = (jobRows ?? []).filter((r) => !isTechRole(r.title)).map((r) => r.id as string);
  for (let i = 0; i < nonTech.length; i += 200) {
    await admin.from("opportunities").delete().in("id", nonTech.slice(i, i + 200));
  }

  // Drop rows from sources we no longer pull (e.g. LeetCode, CodeChef, Coursera were removed
  // because their terms forbid scraping), and curated entries taken out of the list.
  await admin.from("opportunities").delete().not("source", "in", `(${Object.keys(SOURCES).join(",")})`);
  const curatedOk = results.find((r) => r.source === "curated")?.ok;
  const curatedIds = unique.filter((i) => i.source === "curated").map((i) => i.external_id);
  if (curatedOk && curatedIds.length) {
    await admin.from("opportunities").delete().eq("source", "curated").not("external_id", "in", `(${curatedIds.join(",")})`);
  }

  // Drop listings a source stopped returning (cancelled, withdrawn, ended without a date).
  // Upserts bump updated_at, so a row not seen within the window was not in recent runs.
  // Windows: 7 h for the 6-hourly tier (gone from two runs in a row), 30 h for the 12-hourly tier
  // (GDG also rotates chapters across runs). Only sources that succeeded this run are pruned,
  // so an outage never wipes a source. Curated rows have the exact cleanup above.
  const now = Date.now();
  for (const r of results) {
    if (!r.ok || r.source === "curated") continue;
    const windowH = (TIERS.slow as readonly string[]).includes(r.source) ? 30 : 7;
    await admin
      .from("opportunities")
      .delete()
      .eq("source", r.source)
      .lt("updated_at", new Date(now - windowH * 3_600_000).toISOString());
  }

  // Drop stale rows: expired deadlines (> 3 days) and feed jobs older than 60 days.
  const cutoff = new Date(Date.now() - 3 * 86_400_000).toISOString();
  await admin.from("opportunities").delete().lt("deadline", cutoff);
  await admin
    .from("opportunities")
    .delete()
    .in("source", ["remotive", "arbeitnow"])
    .lt("posted_at", new Date(Date.now() - 60 * 86_400_000).toISOString());

  if (run) {
    await admin
      .from("sync_runs")
      .update({ finished_at: new Date().toISOString(), results: { tier, sources: results } })
      .eq("id", run.id);
  }
  return { tier, upserted, results };
}

async function loadActiveOpportunities(admin: SupabaseClient): Promise<MatchableOpportunity[]> {
  const nowIso = new Date().toISOString();
  const all: MatchableOpportunity[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin
      .from("opportunities")
      .select("id, category, title, tags, location, is_remote, deadline, posted_at")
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
  const opps = opportunities ?? (await loadActiveOpportunities(admin));
  const score = buildMatcher(profile);

  const scored = opps
    .map((o) => ({ o, ...score(o) }))
    .filter((m) => m.score >= MATCH_MIN)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_MATCHES);

  await admin.from("user_matches").delete().eq("user_id", profile.id);
  if (scored.length) {
    const rows = scored.map((m) => ({
      user_id: profile.id,
      opportunity_id: m.o.id,
      score: m.score,
      reasons: m.reasons,
    }));
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await admin.from("user_matches").insert(rows.slice(i, i + 500));
      if (error) throw error;
    }
  }

  // Notify about the strongest matches (unique per user+opportunity, so no repeats).
  const notify = scored.filter((m) => m.score >= NOTIFY_MIN).slice(0, 12);
  if (notify.length) {
    await admin.from("notifications").upsert(
      notify.map((m) => ({
        user_id: profile.id,
        opportunity_id: m.o.id,
        type: "match",
        title: `${m.score}% match: ${m.o.title}`,
        body: m.reasons[0] ?? null,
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
