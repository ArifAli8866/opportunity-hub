"use client";

import { ArrowSquareOut, CheckCircle, Sparkle, X } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClass } from "@/components/ui/button";
import { ScoreRing } from "@/components/ui/score-ring";
import { Skeleton } from "@/components/ui/skeleton";
import { CATEGORY_META } from "@/lib/categories";
import type { Opportunity } from "@/lib/types";
import { formatDeadline } from "@/lib/utils";
import { OpportunityLogo } from "./opportunity-logo";

type Insight = { fit_summary: string; strengths: string[]; gaps: string[]; tips: string[] };

export function InsightSheet({
  open,
  onClose,
  opp,
  status,
  onMarkApplied,
}: {
  open: boolean;
  onClose: () => void;
  opp: Opportunity & { score?: number; reasons?: string[] };
  status: "saved" | "applied" | null;
  onMarkApplied: () => void;
}) {
  const [insight, setInsight] = useState<Insight | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  const analyze = async () => {
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/opportunities/${opp.id}/insight`, { method: "POST" });
    const json = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) setError(json.error ?? "Something went wrong");
    else setInsight(json.insight);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={opp.title}>
          <motion.div
            className="absolute inset-0 bg-fg/20 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 260, damping: 32 }}
            className="absolute inset-y-0 right-0 flex w-full max-w-lg flex-col border-l border-border bg-bg shadow-soft"
          >
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <span className="text-xs font-medium uppercase tracking-wider text-fg-subtle">
                {CATEGORY_META[opp.category].singular}
              </span>
              <button type="button" onClick={onClose} aria-label="Close" className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-surface-2 hover:text-fg">
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-6">
              <div className="flex items-start gap-3.5">
                <OpportunityLogo opp={opp} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-fg-muted">{opp.organization}</p>
                  <h2 className="mt-1 text-xl font-semibold leading-snug tracking-tight">{opp.title}</h2>
                </div>
                {typeof opp.score === "number" && <ScoreRing score={opp.score} size={54} />}
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {opp.location && <Badge>{opp.location}</Badge>}
                {opp.deadline && <Badge tone="warn">{formatDeadline(opp.deadline)}</Badge>}
                {opp.reward && <Badge tone="accent">{opp.reward}</Badge>}
                {opp.is_free ? <Badge tone="outline">Free</Badge> : <Badge tone="outline">Paid</Badge>}
              </div>

              {opp.reasons && opp.reasons.length > 0 && (
                <ul className="mt-5 grid gap-1.5">
                  {opp.reasons.map((r) => (
                    <li key={r} className="flex items-center gap-2 text-[13px] text-fg-muted">
                      <CheckCircle size={14} weight="fill" className="text-accent" /> {r}
                    </li>
                  ))}
                </ul>
              )}

              {opp.description && (
                <p className="mt-6 whitespace-pre-line text-sm leading-relaxed text-fg-muted">{opp.description}</p>
              )}

              {opp.tags.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-1.5">
                  {opp.tags.slice(0, 12).map((t) => (
                    <span key={t} className="rounded-md border border-border px-1.5 py-0.5 text-[11px] text-fg-subtle">
                      {t}
                    </span>
                  ))}
                </div>
              )}

              {/* AI insight */}
              <section className="mt-8 rounded-[1.5rem] border border-border bg-surface p-5">
                <div className="flex items-center justify-between">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <Sparkle size={15} weight="fill" className="text-accent" /> AI fit analysis
                  </p>
                  {!insight && !loading && (
                    <Button size="sm" variant="outline" onClick={analyze}>
                      Analyze my fit
                    </Button>
                  )}
                </div>
                {!insight && !loading && !error && (
                  <p className="mt-2 text-[13px] text-fg-subtle">
                    Gemini compares this listing with your profile and suggests how to stand out.
                  </p>
                )}
                {loading && (
                  <div className="mt-4 grid gap-2">
                    <Skeleton className="h-3.5 w-full" />
                    <Skeleton className="h-3.5 w-11/12" />
                    <Skeleton className="h-3.5 w-3/5" />
                    <Skeleton className="mt-3 h-3.5 w-4/5" />
                    <Skeleton className="h-3.5 w-2/3" />
                  </div>
                )}
                {error && <p className="mt-3 text-[13px] text-danger">{error}</p>}
                {insight && (
                  <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-3 grid gap-4 text-[13px] leading-relaxed">
                    <p>{insight.fit_summary}</p>
                    <InsightList title="You bring" items={insight.strengths} />
                    <InsightList title="Gaps" items={insight.gaps} />
                    <InsightList title="Next steps" items={insight.tips} ordered />
                  </motion.div>
                )}
              </section>
            </div>

            <div className="flex items-center gap-2 border-t border-border px-6 py-4">
              <Button variant="outline" onClick={onMarkApplied}>
                <CheckCircle size={15} weight={status === "applied" ? "fill" : "regular"} />
                {status === "applied" ? "Applied" : "Mark as applied"}
              </Button>
              <a href={opp.url} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "md", "ml-auto")}>
                Open listing <ArrowSquareOut size={15} />
              </a>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

function InsightList({ title, items, ordered }: { title: string; items: string[]; ordered?: boolean }) {
  if (!items?.length) return null;
  const L = ordered ? "ol" : "ul";
  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-wider text-fg-subtle">{title}</p>
      <L className={ordered ? "mt-1.5 list-decimal space-y-1 pl-4 text-fg-muted" : "mt-1.5 space-y-1 text-fg-muted"}>
        {items.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </L>
    </div>
  );
}
