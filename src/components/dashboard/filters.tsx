"use client";

import { MagnifyingGlass } from "@phosphor-icons/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { cn } from "@/lib/utils";

const SORTS = [
  { v: "match", label: "Best match" },
  { v: "deadline", label: "Deadline" },
  { v: "newest", label: "Newest" },
];

export function Filters({ total }: { total: number }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");

  const update = (patch: Record<string, string | null>) => {
    const sp = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    sp.delete("page");
    start(() => router.push(`${path}?${sp.toString()}`, { scroll: false }));
  };

  useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get("q") ?? "") !== q) update({ q: q || null });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const sort = params.get("sort") ?? "match";
  const toggle = (k: string) => update({ [k]: params.get(k) ? null : "1" });

  return (
    <div className="@container">
    {/* Search and controls share a row only when the search box keeps a usable width. */}
    <div className="flex flex-col gap-3 @[56rem]:flex-row @[56rem]:items-center">
      <label className="flex h-11 w-full shrink-0 items-center gap-2 rounded-xl @[56rem]:h-10 @[56rem]:w-auto @[56rem]:flex-1 @[56rem]:shrink border border-border bg-surface px-3.5 transition-[border-color,box-shadow] focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15">
        <MagnifyingGlass size={15} className="text-fg-subtle" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter by title, organization or location"
          className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-fg-subtle"
        />
        {pending && <span className="size-3.5 animate-spin rounded-full border-[1.5px] border-fg-subtle border-r-transparent" />}
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-xl border border-border bg-surface p-0.5">
          {SORTS.map((s) => (
            <button
              key={s.v}
              type="button"
              onClick={() => update({ sort: s.v === "match" ? null : s.v })}
              className={cn(
                "h-8 rounded-[10px] px-3 text-xs font-medium transition-colors",
                sort === s.v ? "bg-fg text-bg" : "text-fg-muted hover:text-fg",
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
        {[
          { k: "remote", label: "Remote / online" },
          { k: "free", label: "Free only" },
        ].map((f) => (
          <button
            key={f.k}
            type="button"
            onClick={() => toggle(f.k)}
            aria-pressed={!!params.get(f.k)}
            className={cn(
              "h-9 rounded-xl border px-3 text-xs font-medium transition-colors",
              params.get(f.k) ? "border-accent bg-accent-soft text-accent-ink" : "border-border bg-surface text-fg-muted hover:text-fg",
            )}
          >
            {f.label}
          </button>
        ))}
        <span className="ml-1 font-mono text-xs tabular-nums text-fg-subtle">{total} results</span>
      </div>
    </div>
    </div>
  );
}
