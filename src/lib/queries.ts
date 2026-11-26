import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAllowedCategories, isCategoryAllowed } from "./categories";
import { buildMatcher, type MatchEvaluation } from "./matching";
import type { Category, Opportunity, Profile } from "./types";

export type ScoredOpportunity = Opportunity & {
  score: number;
  reasons: string[];
  evaluation?: MatchEvaluation;
};
export type SavedStatus = "saved" | "applied";

function extractJoinedCategory(opportunity: unknown): Category | null {
  const row = Array.isArray(opportunity) ? opportunity[0] : opportunity;
  if (row && typeof row === "object" && "category" in row && typeof (row as { category?: unknown }).category === "string") {
    return (row as { category: Category }).category;
  }
  return null;
}

export async function getSavedMap(supabase: SupabaseClient, userId: string, profile?: Profile) {
  if (profile) {
    const allowedSet = new Set(getAllowedCategories(profile.preferred_categories));
    const { data } = await supabase
      .from("saved_opportunities")
      .select("opportunity_id, status, opportunity:opportunities(category)")
      .eq("user_id", userId);
    const filtered = (data ?? []).filter((r) => {
      const cat = extractJoinedCategory((r as { opportunity?: unknown }).opportunity);
      return !cat || allowedSet.has(cat);
    });
    return Object.fromEntries(filtered.map((r) => [r.opportunity_id, r.status as SavedStatus])) as Record<string, SavedStatus>;
  }
  const { data } = await supabase.from("saved_opportunities").select("opportunity_id, status").eq("user_id", userId);
  return Object.fromEntries((data ?? []).map((r) => [r.opportunity_id, r.status as SavedStatus])) as Record<string, SavedStatus>;
}

/** Count of AI fit insights created by this user in the past 24 hours (for free-plan quota display). */
export async function getDailyInsightsUsed(supabase: SupabaseClient, userId: string): Promise<number> {
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const { count } = await supabase
    .from("ai_insights")
    .select("opportunity_id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", since);
  return count ?? 0;
}

export type CategoryFilters = {
  q?: string;
  sort?: "match" | "deadline" | "newest";
  remote?: boolean;
  free?: boolean;
  page?: number;
};

export const PAGE_SIZE = 24;

/** All open listings in a category, scored for this user in-process and sorted. */
export async function listCategory(
  supabase: SupabaseClient,
  profile: Profile,
  category: Category,
  f: CategoryFilters,
) {
  if (!isCategoryAllowed(category, profile.preferred_categories)) {
    return { total: 0, page: 1, pages: 1, items: [] as ScoredOpportunity[] };
  }
  const nowIso = new Date().toISOString();
  let query = supabase
    .from("opportunities")
    .select("*")
    .eq("category", category)
    .or(`deadline.is.null,deadline.gt.${nowIso}`)
    .or(`ends_at.is.null,ends_at.gt.${nowIso}`) // events/contests that already finished
    .limit(1500);

  if (f.q) {
    const q = f.q.replace(/[%,()]/g, " ").trim();
    if (q) query = query.or(`title.ilike.%${q}%,organization.ilike.%${q}%,location.ilike.%${q}%`);
  }
  if (f.remote) query = query.eq("is_remote", true);
  if (f.free) query = query.eq("is_free", true);

  const { data, error } = await query;
  if (error) throw error;

  const evaluate = buildMatcher(profile);
  const rows: ScoredOpportunity[] = (data as Opportunity[]).map((o) => {
    const evaluation = evaluate(o);
    return { ...o, score: evaluation.score, reasons: evaluation.reasons, evaluation };
  });

  const sort = f.sort ?? "match";
  rows.sort((a, b) => {
    if (sort === "deadline") {
      const da = a.deadline ? +new Date(a.deadline) : Infinity;
      const db = b.deadline ? +new Date(b.deadline) : Infinity;
      return da - db || b.score - a.score;
    }
    if (sort === "newest") {
      const pa = +new Date(a.posted_at ?? a.created_at);
      const pb = +new Date(b.posted_at ?? b.created_at);
      return pb - pa;
    }
    const eligOrder = (s?: string) => (s === "eligible" ? 2 : s === "conditional" ? 1 : 0);
    const ea = eligOrder(a.evaluation?.eligibility.status);
    const eb = eligOrder(b.evaluation?.eligibility.status);
    if (ea !== eb && (ea === 0 || eb === 0)) return eb - ea;
    return b.score - a.score;
  });

  const page = Math.max(1, f.page ?? 1);
  return {
    total: rows.length,
    page,
    pages: Math.max(1, Math.ceil(rows.length / PAGE_SIZE)),
    items: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
  };
}

/** Stored matches (computed at onboarding / sync) joined with listings. */
export async function getTopMatches(supabase: SupabaseClient, userId: string, limit = 60, profile?: Profile) {
  const { data, error } = await supabase
    .from("user_matches")
    .select("score, reasons, opportunity:opportunities(*)")
    .eq("user_id", userId)
    .order("score", { ascending: false })
    .limit(limit);
  if (error) throw error;
  const now = Date.now();
  const allowedSet = profile ? new Set(getAllowedCategories(profile.preferred_categories)) : null;
  const evaluate = profile ? buildMatcher(profile) : null;
  const items = (data ?? [])
    .filter((r) => r.opportunity)
    .map((r) => {
      const opp = r.opportunity as unknown as Opportunity;
      if (evaluate) {
        const evaluation = evaluate(opp);
        return { ...opp, score: evaluation.score, reasons: evaluation.reasons, evaluation } as ScoredOpportunity;
      }
      return { ...opp, score: r.score, reasons: r.reasons } as ScoredOpportunity;
    })
    .filter(
      (o) =>
        (!allowedSet || allowedSet.has(o.category)) &&
        (!o.deadline || +new Date(o.deadline) > now) &&
        (!o.ends_at || +new Date(o.ends_at) > now) &&
        o.evaluation?.eligibility.status !== "ineligible",
    );

  if (evaluate) {
    items.sort((a, b) => b.score - a.score);
  }
  return items;
}
