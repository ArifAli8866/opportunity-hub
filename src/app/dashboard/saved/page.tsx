import type { Metadata } from "next";
import Link from "next/link";
import { CardGrid } from "@/components/dashboard/card-grid";
import { EmptyState } from "@/components/dashboard/empty-state";
import { buttonClass } from "@/components/ui/button";
import { buildMatcher } from "@/lib/matching";
import { requireProfile } from "@/lib/session";
import type { Opportunity } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Saved" };

export default async function SavedPage({ searchParams }: PageProps<"/dashboard/saved">) {
  const { tab } = await searchParams;
  const { supabase, profile } = await requireProfile();
  const { data } = await supabase
    .from("saved_opportunities")
    .select("status, created_at, opportunity:opportunities(*)")
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false });

  const score = buildMatcher(profile);
  const rows = (data ?? []).filter((r) => r.opportunity);
  const applied = rows.filter((r) => r.status === "applied");
  const active = tab === "applied" ? applied : rows;
  const items = active.map((r) => {
    const o = r.opportunity as unknown as Opportunity;
    return { ...o, ...score(o) };
  });
  const saved = Object.fromEntries(rows.map((r) => [(r.opportunity as unknown as Opportunity).id, r.status as "saved" | "applied"]));

  return (
    <div className="grid gap-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Saved</h1>
          <p className="mt-1 text-sm text-fg-muted">Everything you bookmarked, and what you have applied to.</p>
        </div>
        <div className="flex rounded-xl border border-border bg-surface p-0.5">
          {[
            { v: undefined, label: `All · ${rows.length}` },
            { v: "applied", label: `Applied · ${applied.length}` },
          ].map((t) => (
            <Link
              key={t.label}
              href={t.v ? `?tab=${t.v}` : "/dashboard/saved"}
              className={cn("h-8 rounded-[10px] px-3 text-xs font-medium leading-8", tab === t.v ? "bg-fg text-bg" : "text-fg-muted hover:text-fg")}
            >
              {t.label}
            </Link>
          ))}
        </div>
      </header>
      {items.length ? (
        <CardGrid items={items} saved={saved} showCategory />
      ) : (
        <EmptyState
          title={tab === "applied" ? "Nothing marked as applied" : "Nothing saved yet"}
          body="Tap Save on any listing to keep it here. Open a listing and mark it as applied to track your applications."
          action={<Link href="/dashboard" className={buttonClass("primary")}>Browse matches</Link>}
        />
      )}
    </div>
  );
}
