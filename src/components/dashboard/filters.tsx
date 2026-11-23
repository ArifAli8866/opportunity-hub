"use client";

import { MagnifyingGlass, X } from "@phosphor-icons/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { cn } from "@/lib/utils";

const SORTS = [
  { v: "match", label: "Best match" },
  { v: "deadline", label: "Deadline" },
  { v: "newest", label: "Newest" },
] as const;

export function Filters({ total }: { total: number }) {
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
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const sort = params.get("sort") ?? "match";
  const remote = !!params.get("remote");
  const free = !!params.get("free");
  const toggle = (k: string) => update({ [k]: params.get(k) ? null : "1" });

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
  if (remote) {
    activeChips.push({ key: "remote", label: "Remote / online", onRemove: () => update({ remote: null }) });
  }
  if (free) {
    activeChips.push({ key: "free", label: "Free only", onRemove: () => update({ free: null }) });
  }
  if (sort !== "match") {
    const sortLabel = SORTS.find((s) => s.v === sort)?.label ?? sort;
    activeChips.push({ key: "sort", label: `Sort: ${sortLabel}`, onRemove: () => update({ sort: null }) });
  }

  const clearAll = () => {
    setQ("");
    start(() => router.push(path, { scroll: false }));
  };

  return (
    <div className="@container grid gap-3">
      <div className="flex flex-col gap-3 @[56rem]:flex-row @[56rem]:items-center">
        <div className="flex h-11 w-full min-w-0 shrink-0 items-center gap-2 rounded-2xl border border-border bg-surface px-3.5 transition-[border-color,box-shadow] focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 @[56rem]:h-10 @[56rem]:w-auto @[56rem]:flex-1 @[56rem]:shrink">
          <MagnifyingGlass size={15} className="shrink-0 text-fg-subtle" aria-hidden="true" />
          <input
            type="search"
            data-dashboard-search="true"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Filter listings by title, organization, or location"
            placeholder="Filter by title, organization or location"
            className="h-full min-w-0 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-fg-subtle focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {pending && (
            <span
              aria-label="Updating results"
              className="size-3.5 shrink-0 animate-spin rounded-full border-[1.5px] border-fg-subtle border-r-transparent"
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
              className="grid size-7 shrink-0 place-items-center rounded-lg text-fg-subtle transition-colors hover:bg-surface-2 hover:text-fg"
            >
              <X size={13} weight="bold" />
            </button>
          )}
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <div role="group" aria-label="Sort listings" className="flex flex-wrap rounded-xl border border-border bg-surface p-0.5">
            {SORTS.map((s) => (
              <button
                key={s.v}
                type="button"
                aria-pressed={sort === s.v}
                onClick={() => update({ sort: s.v === "match" ? null : s.v })}
                className={cn(
                  "h-9 rounded-[10px] px-2.5 text-xs font-medium transition-colors sm:h-8 sm:px-3",
                  sort === s.v ? "bg-fg text-bg" : "text-fg-muted hover:text-fg",
                )}
              >
                {s.label}
              </button>
            ))}
          </div>

          {[
            { k: "remote", label: "Remote / online", active: remote },
            { k: "free", label: "Free only", active: free },
          ].map((f) => (
            <button
              key={f.k}
              type="button"
              onClick={() => toggle(f.k)}
              aria-pressed={f.active}
              className={cn(
                "h-9 rounded-xl border px-3 text-xs font-medium transition-colors",
                f.active ? "border-accent bg-accent-soft text-accent-ink" : "border-border bg-surface text-fg-muted hover:text-fg",
              )}
            >
              {f.label}
            </button>
          ))}

          <span
            aria-live="polite"
            className="inline-flex h-9 items-center rounded-xl bg-surface-2 px-3 font-mono text-xs font-medium tabular-nums text-fg-muted"
          >
            {total.toLocaleString()} {total === 1 ? "result" : "results"}
          </span>
        </div>
      </div>

      {/* Removable active filter chips + Clear all */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" aria-label="Active filters">
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onRemove}
              aria-label={`Remove ${chip.label}`}
              className="inline-flex h-8 max-w-full items-center gap-1.5 rounded-full border border-accent/35 bg-accent-soft/60 pl-3 pr-2 text-xs font-medium text-accent-ink transition-colors hover:bg-accent-soft"
            >
              <span className="truncate">{chip.label}</span>
              <X size={12} weight="bold" aria-hidden="true" className="shrink-0" />
            </button>
          ))}
          <button
            type="button"
            onClick={clearAll}
            className="inline-flex h-8 items-center rounded-full px-2.5 text-xs font-medium text-fg-muted underline-offset-4 transition-colors hover:text-fg hover:underline"
          >
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}
