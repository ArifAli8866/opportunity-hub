"use client";

import { FilePdf } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { memo, useEffect, useState } from "react";

const SKILLS = ["python", "pytorch", "react", "sql", "computer vision", "docker"];

export const ResumeParseDemo = memo(function ResumeParseDemo() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setN((v) => (v >= SKILLS.length + 3 ? 0 : v + 1)), 650);
    return () => clearInterval(t);
  }, []);
  const parsing = n < SKILLS.length;

  return (
    <div className="rounded-[1.75rem] border border-border bg-surface p-5 shadow-soft">
      <div className="flex items-center gap-3 rounded-2xl border border-dashed border-border-strong bg-bg p-3">
        <span className="grid size-10 place-items-center rounded-xl bg-danger/10 text-danger">
          <FilePdf size={20} weight="duotone" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium">zara_qureshi_resume.pdf</p>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-2">
            <motion.div
              className="h-full rounded-full bg-accent"
              animate={{ width: `${Math.min(100, (n / SKILLS.length) * 100)}%` }}
              transition={{ type: "spring", stiffness: 100, damping: 20 }}
            />
          </div>
        </div>
        <span className="font-mono text-[11px] text-fg-subtle">{parsing ? "reading" : "done"}</span>
      </div>
      <p className="mb-2 mt-4 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">Extracted skills</p>
      <div className="flex min-h-16 flex-wrap content-start gap-1.5">
        <AnimatePresence>
          {SKILLS.slice(0, n).map((s) => (
            <motion.span
              key={s}
              initial={{ opacity: 0, scale: 0.7, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 400, damping: 22 }}
              className="rounded-lg bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent-ink"
            >
              {s}
            </motion.span>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
});
