"use client";

import {
  Buildings,
  CheckCircle,
  Clock,
  CurrencyDollar,
  GlobeHemisphereWest,
  MagnifyingGlass,
  MapPin,
  ShieldCheck,
  Target,
  Trophy,
  X,
} from "@phosphor-icons/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";

const SORTS = [
  { v: "match", label: "Best match" },
  { v: "deadline", label: "Deadline" },
  { v: "newest", label: "Newest" },
] as const;

type ContextualFilter = {
  param: "reward" | "free" | "soon";
  label: string;
  chipLabel: string;
  icon: typeof CurrencyDollar;
};

function getContextualFilter(category?: Category): ContextualFilter {
  switch (category) {
    case "jobs":
    case "internships":
    case "research":
      return {
        param: "reward",
        label: "Paid / Stipend",
        chipLabel: "Paid / Stipend listed",
        icon: CurrencyDollar,
      };
    case "hackathons":
    case "competitions":
      return {
        param: "reward",
        label: "Prizes listed",
        chipLabel: "Prize pool listed",
        icon: Trophy,
      };
    case "scholarships":
      return {
        param: "reward",
        label: "Funded",
        chipLabel: "Funded scholarship",
        icon: CurrencyDollar,
      };
    case "events":
      return {
        param: "soon",
        label: "This month",
        chipLabel: "Happening within 30 days",
        icon: Clock,
      };
    case "courses":
    default:
      return {
        param: "free",
        label: "Free course",
        chipLabel: "Free course",
        icon: CheckCircle,
      };
  }
}

export function Filters({ category, total }: { category?: Category; total: number }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const urlQ = params.get("q") ?? "";
  const [prevUrlQ, setPrevUrlQ] = useState(urlQ);
  const [q, setQ] = useState(urlQ);

  // Sync local input when URL changes externally (e.g. header search or Clear all)
  if (prevUrlQ !== urlQ) {
    setPrevUrlQ(urlQ);
    setQ(urlQ);
  }

  const update = (patch: Record<string, string | null>) => {
    const sp = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    sp.delete("page");
    const qs = sp.toString();
    start(() => router.push(qs ? `${path}?${qs}` : path, { scroll: false }));
  };

  useEffect(() => {
    const t = setTimeout(() => {
      if (urlQ !== q) update({ q: q.trim() || null });
    }, 280);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const sort = params.get("sort") ?? "match";
  const rawMode = params.get("mode") ?? (params.get("remote") ? "remote" : null);
  const mode = rawMode === "remote" || rawMode === "onsite" ? rawMode : null;
  const strong = !!params.get("strong");
  const eligible = !!params.get("eligible");
  const local = !!params.get("local");

  const contextual = getContextualFilter(category);
  const contextualActive = !!params.get(contextual.param);
  const ContextualIcon = contextual.icon;

  const toggleFlag = (k: string) => update({ [k]: params.get(k) ? null : "1" });
  const toggleMode = (m: "remote" | "onsite") =>
    update({ mode: mode === m ? null : m, remote: null });

  const activeChips: { key: string; label: string; onRemove: () => void }[] = [];
  if (urlQ.trim()) {
    activeChips.push({
      key: "q",
      label: `Search: “${urlQ.trim()}”`,
      onRemove: () => {
        setQ("");
        update({ q: null });
      },
    });
  }
  if (mode === "remote") {
    activeChips.push({
      key: "mode",
      label: "Remote / Online",
      onRemove: () => update({ mode: null, remote: null }),
    });
  } else if (mode === "onsite") {
    activeChips.push({
      key: "mode",
      label: "In-person / On-site",
      onRemove: () => update({ mode: null, remote: null }),
    });
  }
  if (strong) {
    activeChips.push({
      key: "strong",
      label: "Strong match (70+)",
      onRemove: () => update({ strong: null }),
    });
  }
  if (eligible) {
    activeChips.push({
      key: "eligible",
      label: "Eligible for me",
      onRemove: () => update({ eligible: null }),
    });
  }
  if (contextualActive) {
    activeChips.push({
      key: contextual.param,
      label: contextual.chipLabel,
      onRemove: () => update({ [contextual.param]: null }),
    });
  }
  if (local) {
    activeChips.push({
      key: "local",
      label: "Local / In-person",
      onRemove: () => update({ local: null }),
    });
  }
  if (sort !== "match") {
    const sortLabel = SORTS.find((s) => s.v === sort)?.label ?? sort;
    activeChips.push({
      key: "sort",
      label: `Sort: ${sortLabel}`,
      onRemove: () => update({ sort: null }),
    });
  }

  const clearAll = () => {
    setQ("");
    start(() => router.push(path, { scroll: false }));
  };

  return (
    <div className="@container grid gap-3 rounded-2xl border border-border bg-surface p-3.5 shadow-xs sm:p-4">
      {/* Top row: Search input + Sort selector + Results count */}
      <div className="flex flex-col gap-2.5 @[56rem]:flex-row @[56rem]:items-center">
        <div className="flex h-10 w-full min-w-0 shrink-0 items-center gap-2 rounded-xl border border-border bg-bg-subtle px-3.5 transition-[border-color,box-shadow] focus-within:border-accent focus-within:bg-surface focus-within:ring-2 focus-within:ring-accent/20 @[56rem]:w-auto @[56rem]:flex-1 @[56rem]:shrink">
          <MagnifyingGlass size={15} className="shrink-0 text-fg-subtle" aria-hidden="true" />
          <input
            type="search"
            data-dashboard-search="true"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Filter listings by title, organization, skills, or location"
            placeholder="Search by title, company, skill, or city…"
            className="h-full min-w-0 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-fg-subtle focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {pending && (
            <span
              aria-label="Updating results"
              className="size-3.5 shrink-0 animate-spin rounded-full border-[1.5px] border-accent border-r-transparent"
            />
          )}
          {q && (
            <button
              type="button"
              onClick={() => {
                setQ("");
                update({ q: null });
              }}
              aria-label="Clear search"
              className="grid size-6 shrink-0 place-items-center rounded-md text-fg-subtle transition-colors hover:bg-surface-2 hover:text-fg"
            >
              <X size={13} weight="bold" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 @[56rem]:justify-end">
          <div role="group" aria-label="Sort listings" className="flex rounded-xl border border-border bg-bg-subtle p-0.5">
            {SORTS.map((s) => (
              <button
                key={s.v}
                type="button"
                aria-pressed={sort === s.v}
                onClick={() => update({ sort: s.v === "match" ? null : s.v })}
                className={cn(
                  "h-8 rounded-[10px] px-2.5 text-xs font-medium transition-colors sm:px-3",
                  sort === s.v ? "bg-fg text-bg shadow-xs" : "text-fg-muted hover:text-fg",
                )}
              >
                {s.label}
              </button>
            ))}
          </div>

          <span
            aria-live="polite"
            className="inline-flex h-9 items-center rounded-xl bg-accent-soft/60 px-3 font-mono text-xs font-semibold tabular-nums text-accent-ink"
          >
            {total.toLocaleString()} {total === 1 ? "listing" : "listings"}
          </span>
        </div>
      </div>

      {/* Second row: Quick human-understandable filter pills */}
      <div className="flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-2.5">
        <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
          Filter:
        </span>

        {/* Mode filters: Remote/Online vs In-person */}
        <button
          type="button"
          onClick={() => toggleMode("remote")}
          aria-pressed={mode === "remote"}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors",
            mode === "remote"
              ? "border-accent bg-accent-soft text-accent-ink"
              : "border-border bg-bg-subtle/60 text-fg-muted hover:border-border-strong hover:text-fg",
          )}
        >
          <GlobeHemisphereWest size={13} weight="duotone" aria-hidden="true" />
          <span>Remote / Online</span>
        </button>

        {category !== "courses" && (
          <button
            type="button"
            onClick={() => toggleMode("onsite")}
            aria-pressed={mode === "onsite"}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors",
              mode === "onsite"
                ? "border-accent bg-accent-soft text-accent-ink"
                : "border-border bg-bg-subtle/60 text-fg-muted hover:border-border-strong hover:text-fg",
            )}
          >
            <Buildings size={13} weight="duotone" aria-hidden="true" />
            <span>In-person</span>
          </button>
        )}

        {/* Match quality & eligibility */}
        <button
          type="button"
          onClick={() => toggleFlag("strong")}
          aria-pressed={strong}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors",
            strong
              ? "border-accent bg-accent-soft text-accent-ink"
              : "border-border bg-bg-subtle/60 text-fg-muted hover:border-border-strong hover:text-fg",
          )}
        >
          <Target size={13} weight="duotone" aria-hidden="true" />
          <span>Strong match (70+)</span>
        </button>

        <button
          type="button"
          onClick={() => toggleFlag("eligible")}
          aria-pressed={eligible}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors",
            eligible
              ? "border-accent bg-accent-soft text-accent-ink"
              : "border-border bg-bg-subtle/60 text-fg-muted hover:border-border-strong hover:text-fg",
          )}
        >
          <ShieldCheck size={13} weight="duotone" aria-hidden="true" />
          <span>Eligible for me</span>
        </button>

        {/* Category-contextual filter (Paid / Prizes / Funded / Free course / This month) */}
        <button
          type="button"
          onClick={() => toggleFlag(contextual.param)}
          aria-pressed={contextualActive}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors",
            contextualActive
              ? "border-accent bg-accent-soft text-accent-ink"
              : "border-border bg-bg-subtle/60 text-fg-muted hover:border-border-strong hover:text-fg",
          )}
        >
          <ContextualIcon size={13} weight="duotone" aria-hidden="true" />
          <span>{contextual.label}</span>
        </button>

        {/* Local / In-person filter */}
        <button
          type="button"
          onClick={() => toggleFlag("local")}
          aria-pressed={local}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors",
            local
              ? "border-accent bg-accent-soft text-accent-ink"
              : "border-border bg-bg-subtle/60 text-fg-muted hover:border-border-strong hover:text-fg",
          )}
        >
          <MapPin size={13} weight="duotone" aria-hidden="true" />
          <span>Local / In-person</span>
        </button>

        {activeChips.length > 0 && (
          <button
            type="button"
            onClick={clearAll}
            className="ml-auto inline-flex h-8 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-danger transition-colors hover:bg-danger/10"
          >
            <X size={12} weight="bold" aria-hidden="true" />
            <span>Reset filters</span>
          </button>
        )}
      </div>

      {/* Removable active filter chips */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-2.5" aria-label="Active filters">
          <span className="mr-1 text-[11px] font-medium text-fg-subtle">Active:</span>
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onRemove}
              aria-label={`Remove ${chip.label}`}
              className="inline-flex h-7 max-w-full items-center gap-1.5 rounded-full border border-accent/35 bg-accent-soft/65 pl-2.5 pr-2 text-xs font-medium text-accent-ink transition-colors hover:bg-accent-soft"
            >
              <span className="truncate">{chip.label}</span>
              <X size={11} weight="bold" aria-hidden="true" className="shrink-0" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
