"use client";

import { Plus, X } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";

export function TagInput({
  value,
  onChange,
  suggestions = [],
  placeholder = "Type and press Enter",
  id,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  suggestions?: string[];
  placeholder?: string;
  id?: string;
}) {
  const [draft, setDraft] = useState("");
  const autoId = useId();
  const inputId = id ?? autoId;
  const lower = new Set(value.map((v) => v.toLowerCase()));

  const add = (raw: string) => {
    const parts = raw.split(",").map((s) => s.trim()).filter(Boolean);
    const next = [...value];
    for (const p of parts) if (!next.some((v) => v.toLowerCase() === p.toLowerCase())) next.push(p);
    onChange(next);
    setDraft("");
  };

  const remaining = suggestions.filter(
    (s) => !lower.has(s.toLowerCase()) && (!draft || s.toLowerCase().includes(draft.toLowerCase())),
  );

  return (
    <div className="grid gap-2.5">
      <div
        className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border border-border bg-surface p-1.5 transition-[border-color,box-shadow] focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15"
        onClick={() => document.getElementById(inputId)?.focus()}
      >
        <AnimatePresence initial={false}>
          {value.map((t) => (
            <motion.span
              key={t}
              layout
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: "spring", stiffness: 400, damping: 28 }}
              className="inline-flex items-center gap-1 rounded-lg bg-accent-soft py-1 pl-2.5 pr-1 text-[13px] font-medium text-accent-ink"
            >
              {t}
              <button
                type="button"
                aria-label={`Remove ${t}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onChange(value.filter((v) => v !== t));
                }}
                className="grid size-5 place-items-center rounded-md hover:bg-accent/20"
              >
                <X size={11} weight="bold" />
              </button>
            </motion.span>
          ))}
        </AnimatePresence>
        <input
          id={inputId}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === ",") && draft.trim()) {
              e.preventDefault();
              add(draft);
            } else if (e.key === "Backspace" && !draft && value.length) {
              onChange(value.slice(0, -1));
            }
          }}
          onBlur={() => draft.trim() && add(draft)}
          placeholder={value.length ? "" : placeholder}
          className="h-8 min-w-32 flex-1 bg-transparent px-2 text-sm outline-none placeholder:text-fg-subtle"
        />
      </div>
      {remaining.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {remaining.slice(0, 14).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => add(s)}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg border border-dashed border-border px-2 py-1 text-xs text-fg-muted transition-colors hover:border-accent hover:text-accent-ink",
              )}
            >
              <Plus size={10} weight="bold" />
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
