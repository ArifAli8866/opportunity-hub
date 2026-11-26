import type { Metadata } from "next";
import { SavedView, type SavedEntry } from "@/components/dashboard/saved-view";
import { buildMatcher } from "@/lib/matching";
import { requireProfile } from "@/lib/session";
import type { Opportunity } from "@/lib/types";

export const metadata: Metadata = { title: "Saved" };

export default async function SavedPage({ searchParams }: PageProps<"/dashboard/saved">) {
  const { tab } = await searchParams;
  const { supabase, profile } = await requireProfile();
  const { data } = await supabase
    .from("saved_opportunities")
    .select("status, created_at, opportunity:opportunities(*)")
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false });

  const evaluate = buildMatcher(profile);
  const rows = (data ?? []).filter((r) => r.opportunity);

  const entries: SavedEntry[] = rows.map((r) => {
    const o = r.opportunity as unknown as Opportunity;
    const evaluation = evaluate(o);
    return {
      opp: { ...o, score: evaluation.score, reasons: evaluation.reasons, evaluation },
      status: r.status === "applied" ? "applied" : "saved",
      savedAt: r.created_at,
    };
  });

  return <SavedView initialEntries={entries} initialTab={tab === "applied" ? "applied" : "all"} />;
}
