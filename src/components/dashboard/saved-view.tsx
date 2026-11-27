"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CategoryIcon } from "@/components/category-icon";
import { CardGrid } from "@/components/dashboard/card-grid";
import { EmptyState } from "@/components/dashboard/empty-state";
import type { CardOpportunity } from "@/components/dashboard/opportunity-card";
import { buttonClass } from "@/components/ui/button";
import { CATEGORY_META } from "@/lib/categories";
import { onSavedSync } from "@/lib/client-events";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";

export type SavedEntry = {
  opp: CardOpportunity;
  status: "saved" | "applied";
  savedAt: string;
};

type SortKey = "saved" | "match" | "deadline";

const SORTS: { v: SortKey; label: string }[] = [
  { v: "saved", label: "Recently saved" },
  { v: "match", label: "Best match" },
  { v: "deadline", label: "Soonest deadline" },
];

export function SavedView({
  initialEntries,
  initialTab,
  primaryCategory,
}: {
  initialEntries: SavedEntry[];
  initialTab: "all" | "applied";
  primaryCategory: Category;
}) {
  const [prevInitialEntries, setPrevInitialEntries] = useState(initialEntries);
  const [prevInitialTab, setPrevInitialTab] = useState(initialTab);
  const [entries, setEntries] = useState<SavedEntry[]>(initialEntries);
  const [tab, setTab] = useState<"all" | "applied">(initialTab);
  const [sort, setSort] = useState<SortKey>("saved");
  const [categoryFilter, setCategoryFilter] = useState<Category | "all">("all");

  if (prevInitialEntries !== initialEntries) {
    setPrevInitialEntries(initialEntries);
    setEntries(initialEntries);
  }
  if (prevInitialTab !== initialTab) {
    setPrevInitialTab(initialTab);
    setTab(initialTab);
  }

  // Keep All/Applied counts and card list consistent in real time as the user toggles Save / Applied.
  useEffect(() => {
    return onSavedSync(({ opportunityId, status }) => {
      setEntries((prev) => {
        if (!status) return prev.filter((e) => e.opp.id !== opportunityId);
        return prev.map((e) => (e.opp.id === opportunityId ? { ...e, status } : e));
      });
    });
  }, []);

  const appliedEntries = useMemo(() => entries.filter((e) => e.status === "applied"), [entries]);
  const baseEntries = tab === "applied" ? appliedEntries : entries;

  const categoryCounts = useMemo(() => {
    const counts = new Map<Category, number>();
    for (const e of baseEntries) {
      counts.set(e.opp.category, (counts.get(e.opp.category) ?? 0) + 1);
    }
    return [...counts.entries()];
  }, [baseEntries]);

  const visibleEntries = useMemo(() => {
    const filtered =
      categoryFilter === "all"
        ? baseEntries
        : baseEntries.filter((e) => e.opp.category === categoryFilter);
    return [...filtered].sort((a, b) => {
      if (sort === "match") return (b.opp.score ?? 0) - (a.opp.score ?? 0);
      if (sort === "deadline") {
        const da = a.opp.deadline ? +new Date(a.opp.deadline) : Infinity;
        const db = b.opp.deadline ? +new Date(b.opp.deadline) : Infinity;
        return da - db || (b.opp.score ?? 0) - (a.opp.score ?? 0);
      }
      return +new Date(b.savedAt) - +new Date(a.savedAt);
    });
  }, [baseEntries, categoryFilter, sort]);

  const savedMap = useMemo(
    () => Object.fromEntries(entries.map((e) => [e.opp.id, e.status])) as Record<string, "saved" | "applied">,
    [entries],
  );

  return (
    <div className="grid gap-6 sm:gap-8">
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Saved</h1>
          <p className="mt-1 text-sm text-fg-muted">
            Everything you bookmarked or marked as applied, synced across your feed.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="Saved view" className="flex rounded-xl border border-border bg-surface p-0.5">
            {[
              { id: "all" as const, href: "/dashboard/saved", label: "All", count: entries.length },
              { id: "applied" as const, href: "/dashboard/saved?tab=applied", label: "Applied", count: appliedEntries.length },
            ].map((t) => {
              const active = tab === t.id;
              return (
                <Link
                  key={t.id}
                  href={t.href}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-xs font-medium transition-colors sm:h-8",
                    active ? "bg-fg text-bg" : "text-fg-muted hover:text-fg",
                  )}
                >
                  <span>{t.label}</span>
                  <span className={cn("font-mono text-[11px] tabular-nums", active ? "text-bg/80" : "text-fg-subtle")}>
                    {t.count}
                  </span>
                </Link>
              );
            })}
          </div>

          {visibleEntries.length > 1 && (
            <div role="group" aria-label="Sort saved opportunities" className="flex flex-wrap rounded-xl border border-border bg-surface p-0.5">
              {SORTS.map((s) => (
                <button
                  key={s.v}
                  type="button"
                  aria-pressed={sort === s.v}
                  onClick={() => setSort(s.v)}
                  className={cn(
                    "h-9 rounded-[10px] px-2.5 text-xs font-medium transition-colors sm:h-8 sm:px-3",
                    sort === s.v ? "bg-accent-soft text-accent-ink" : "text-fg-muted hover:text-fg",
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {categoryCounts.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter saved by category">
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            aria-pressed={categoryFilter === "all"}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors",
              categoryFilter === "all"
                ? "border-accent bg-accent-soft text-accent-ink"
                : "border-border bg-surface text-fg-muted hover:text-fg",
            )}
          >
            All sections ({baseEntries.length})
          </button>
          {categoryCounts.map(([cat, count]) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(categoryFilter === cat ? "all" : cat)}
              aria-pressed={categoryFilter === cat}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors",
                categoryFilter === cat
                  ? "border-accent bg-accent-soft text-accent-ink"
                  : "border-border bg-surface text-fg-muted hover:text-fg",
              )}
            >
              <CategoryIcon category={cat} className="size-3.5" />
              <span>{CATEGORY_META[cat].label}</span>
              <span className="font-mono text-[11px] tabular-nums opacity-75">{count}</span>
            </button>
          ))}
        </div>
      )}

      {visibleEntries.length > 0 ? (
        <CardGrid items={visibleEntries.map((e) => e.opp)} saved={savedMap} showCategory />
      ) : tab === "applied" && entries.length > 0 ? (
        <EmptyState
          title="Nothing marked as applied yet"
          body={`You have ${entries.length} saved ${entries.length === 1 ? "listing" : "listings"}. Click “Mark applied” on any listing card or in its details sheet once you submit an application.`}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link
                href="/dashboard/saved"
                onClick={() => setTab("all")}
                className={buttonClass("primary")}
              >
                View all saved ({entries.length})
              </Link>
              <Link href="/dashboard" className={buttonClass("outline")}>
                Browse matches
              </Link>
            </div>
          }
        />
      ) : (
        <EmptyState
          title={tab === "applied" ? "No applications tracked yet" : "Nothing saved yet"}
          body="Use Save to bookmark opportunities for later, or click Mark applied directly on any listing to track where you have applied."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link href="/dashboard" className={buttonClass("primary")}>
                Browse matches
              </Link>
              <Link href={`/dashboard/${primaryCategory}`} className={buttonClass("outline")}>
                Explore {CATEGORY_META[primaryCategory].label.toLowerCase()}
              </Link>
            </div>
          }
        />
      )}
    </div>
  );
}
