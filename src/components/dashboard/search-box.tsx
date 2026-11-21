"use client";

import { MagnifyingGlass } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CATEGORY_META } from "@/lib/categories";
import { CATEGORIES, type Category } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Header search. `className` overrides visibility/size (the phone menu shows it full width). */
export function SearchBox({ className, onSearch }: { className?: string; onSearch?: () => void } = {}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Category>("internships");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        router.push(`/dashboard/${cat}?q=${encodeURIComponent(q)}`);
        onSearch?.();
      }}
      className={cn(
        "hidden h-9 max-w-md flex-1 items-center gap-2 rounded-full border border-border bg-surface pl-3.5 pr-1 transition-[border-color,box-shadow] focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15 md:flex",
        className,
      )}
    >
      <MagnifyingGlass size={15} className="text-fg-subtle" />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search titles, companies, places…"
        className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-fg-subtle"
        aria-label="Search"
      />
      <select
        value={cat}
        onChange={(e) => setCat(e.target.value as Category)}
        aria-label="Category"
        className="h-7 rounded-full bg-surface-2 px-2.5 text-xs text-fg-muted outline-none"
      >
        {CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {CATEGORY_META[c].label}
          </option>
        ))}
      </select>
    </form>
  );
}
