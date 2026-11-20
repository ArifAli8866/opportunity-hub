"use client";

import {
  ArrowSquareOut,
  BookmarkSimple,
  CalendarBlank,
  Coins,
  MapPin,
  Sparkle,
} from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";
import { CategoryIcon } from "@/components/category-icon";
import { Badge } from "@/components/ui/badge";
import { ScoreRing } from "@/components/ui/score-ring";
import { CATEGORY_META } from "@/lib/categories";
import { createClient } from "@/lib/supabase/client";
import type { Opportunity } from "@/lib/types";
import { cn, daysUntil, formatDeadline, initials } from "@/lib/utils";
import { InsightSheet } from "./insight-sheet";

export type CardOpportunity = Opportunity & { score?: number; reasons?: string[] };
type Status = "saved" | "applied" | null;

export function OpportunityCard({
  opp,
  initialStatus = null,
  showCategory = false,
  index = 0,
}: {
  opp: CardOpportunity;
  initialStatus?: Status;
  showCategory?: boolean;
  index?: number;
}) {
  const [status, setStatus] = useState<Status>(initialStatus);
  const [open, setOpen] = useState(false);
  const deadline = formatDeadline(opp.deadline);
  const left = daysUntil(opp.deadline);
  const soon = left !== null && left < 7;
  const [logoOk, setLogoOk] = useState(!!opp.logo_url);

  const setSaved = async (next: Status) => {
    const prev = status;
    setStatus(next);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = next
      ? await supabase
          .from("saved_opportunities")
          .upsert({ user_id: user.id, opportunity_id: opp.id, status: next })
      : await supabase.from("saved_opportunities").delete().eq("user_id", user.id).eq("opportunity_id", opp.id);
    if (error) {
      setStatus(prev);
      toast.error("Could not update. Try again.");
    } else if (next === "saved" && !prev) toast.success("Saved");
  };

  return (
    <>
      <motion.article
        layout
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 140, damping: 20, delay: Math.min(index, 12) * 0.035 }}
        className="group relative flex flex-col rounded-[1.5rem] border border-border bg-surface p-5 transition-[border-color,box-shadow] duration-300 hover:border-border-strong hover:shadow-soft"
      >
        <div className="flex items-start gap-3.5">
          <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl border border-border bg-surface-2 font-mono text-xs font-semibold text-fg-muted">
            {opp.logo_url && logoOk ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={opp.logo_url} alt="" className="size-full object-cover" loading="lazy" onError={() => setLogoOk(false)} />
            ) : (
              initials(opp.organization ?? opp.title)
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs text-fg-subtle">
              {showCategory && (
                <span className="flex items-center gap-1">
                  <CategoryIcon category={opp.category} className="size-3.5" />
                  {CATEGORY_META[opp.category].singular}
                  <span aria-hidden>·</span>
                </span>
              )}
              <span className="truncate">{opp.organization}</span>
            </div>
            <h3 className="mt-0.5 line-clamp-2 text-[15px] font-semibold leading-snug tracking-tight">
              <button type="button" onClick={() => setOpen(true)} className="text-left after:absolute after:inset-0 after:content-['']">
                {opp.title}
              </button>
            </h3>
          </div>
          {typeof opp.score === "number" && <ScoreRing score={opp.score} size={42} />}
        </div>

        <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
          {opp.location && (
            <Badge>
              <MapPin size={11} /> {opp.location.length > 28 ? opp.location.slice(0, 27) + "…" : opp.location}
            </Badge>
          )}
          {opp.is_remote && !/remote|online/i.test(opp.location ?? "") && <Badge>Remote</Badge>}
          {deadline && (
            <Badge tone={soon ? "warn" : "neutral"}>
              <CalendarBlank size={11} /> {deadline}
            </Badge>
          )}
          {opp.reward && (
            <Badge tone="accent">
              <Coins size={11} /> {opp.reward.length > 30 ? opp.reward.slice(0, 29) + "…" : opp.reward}
            </Badge>
          )}
          {!opp.is_free && <Badge tone="outline">Paid</Badge>}
        </div>

        {opp.reasons && opp.reasons.length > 0 && (
          <p className="mt-3 line-clamp-1 text-xs text-fg-muted">
            <span className="text-accent-ink">●</span> {opp.reasons[0]}
          </p>
        )}

        <div className="relative z-10 mt-4 flex items-center gap-1.5 border-t border-border pt-3.5">
          <button
            type="button"
            onClick={() => setSaved(status ? null : "saved")}
            aria-pressed={!!status}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors active:scale-95",
              status ? "bg-accent-soft text-accent-ink" : "text-fg-muted hover:bg-surface-2 hover:text-fg",
            )}
          >
            <BookmarkSimple size={14} weight={status ? "fill" : "regular"} />
            {status === "applied" ? "Applied" : status ? "Saved" : "Save"}
          </button>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg active:scale-95"
          >
            <Sparkle size={14} /> AI fit
          </button>
          <a
            href={opp.url}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-lg bg-fg px-3 text-xs font-medium text-bg transition-transform active:scale-95"
          >
            {opp.category === "courses" ? "View" : opp.category === "competitions" ? "Register" : "Apply"}
            <ArrowSquareOut size={13} />
          </a>
        </div>
      </motion.article>

      <InsightSheet
        open={open}
        onClose={() => setOpen(false)}
        opp={opp}
        status={status}
        onMarkApplied={() => setSaved(status === "applied" ? "saved" : "applied")}
      />
    </>
  );
}

