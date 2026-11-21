"use client";

import {
  ArrowsClockwise,
  ArrowSquareOut,
  BookmarkSimple,
  CalendarDots,
  ChatCircleDots,
  CheckCircle,
  Clock,
  Coins,
  Infinity as InfinityIcon,
  MapPin,
  Repeat,
  Tag,
  type Icon,
} from "@phosphor-icons/react";
import { motion } from "motion/react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { toast } from "sonner";
import { CategoryArt } from "@/components/category-art";
import { CategoryIcon } from "@/components/category-icon";
import { Badge } from "@/components/ui/badge";
import { ScoreRing } from "@/components/ui/score-ring";
import { CATEGORY_META } from "@/lib/categories";
import {
  displayCategory,
  opportunityChips,
  opportunityTiming,
  type DateTile,
  type StatusTone,
  type TileIcon,
} from "@/lib/opportunity-facts";
import { createClient } from "@/lib/supabase/client";
import type { Opportunity } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useChatbot } from "./chatbot-provider";
import { OpportunityLogo } from "./opportunity-logo";

// Loaded only when someone opens a map, so Leaflet never weighs down the listing pages.
const LocationMapDialog = dynamic(() => import("./location-map-dialog").then((m) => m.LocationMapDialog), { ssr: false });

const NOT_A_PLACE = /^(online|remote|virtual|worldwide|anywhere|global|tba|tbd|hybrid)$/i;

export type CardOpportunity = Opportunity & { score?: number; reasons?: string[] };

const WARN_INK = "text-[color-mix(in_oklch,var(--warn),var(--fg)_35%)]";

/**
 * Status colours, kept minimal to match the site: neutral by default, the emerald accent for
 * open/live, amber only when time is running out. Only "Live now" gets a solid pill.
 */
const STATUS: Record<StatusTone, { pill: string; countdown: string; bar: string }> = {
  live: { pill: "bg-accent text-accent-fg", countdown: "text-accent-ink", bar: "bg-accent" },
  open: { pill: "bg-accent-soft text-accent-ink", countdown: "text-accent-ink", bar: "bg-accent" },
  soon: { pill: `bg-warn/12 ${WARN_INK}`, countdown: WARN_INK, bar: "bg-warn" },
  closing: { pill: `bg-warn/12 ${WARN_INK}`, countdown: WARN_INK, bar: "bg-warn" },
  upcoming: { pill: "bg-surface-2 text-fg-muted", countdown: "text-fg-muted", bar: "bg-accent" },
  neutral: { pill: "bg-surface-2 text-fg-muted", countdown: "text-fg-muted", bar: "bg-accent" },
  ended: { pill: "bg-danger/10 text-danger", countdown: "text-danger", bar: "bg-fg-subtle" },
};

const TILE_ICON: Record<TileIcon, Icon> = {
  anytime: Clock,
  open: InfinityIcon,
  rolling: ArrowsClockwise,
  yearly: Repeat,
  tba: CalendarDots,
};

/**
 * Minimal calendar tile, identical on every card: white surface, hairline border, month in the
 * accent and the day in the text colour. Undated listings show a muted label and icon instead.
 */
function CalendarTile({ tile }: { tile: DateTile }) {
  const I = tile.kind === "label" ? TILE_ICON[tile.icon] : null;
  return (
    <div
      aria-hidden
      className="flex h-[52px] w-12 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-border bg-surface"
    >
      <span
        className={cn(
          "font-semibold uppercase leading-none",
          // Month: airy spacing. Labels ("ANYTIME", "ROLLING") are longer, so tighter to fit the tile.
          tile.kind === "date" ? "text-[9.5px] tracking-[0.1em] text-accent-ink" : "text-[8.5px] tracking-[0.02em] text-fg-subtle",
        )}
      >
        {tile.kind === "date" ? tile.month : tile.label}
      </span>
      {tile.kind === "date" ? (
        <span className="text-[19px] font-semibold leading-none tabular-nums tracking-tight text-fg">{tile.day}</span>
      ) : (
        I && <I size={17} className="text-fg-muted" />
      )}
    </div>
  );
}
type Status = "saved" | "applied" | null;

export function OpportunityCard({
  opp,
  initialStatus = null,
  index = 0,
}: {
  opp: CardOpportunity;
  initialStatus?: Status;
  /** No longer needed: every card shows its category in the corner tag. Kept so callers still compile. */
  showCategory?: boolean;
  index?: number;
}) {
  const { openWithOpportunity } = useChatbot();
  const [status, setStatus] = useState<Status>(initialStatus);
  const [mapOpen, setMapOpen] = useState(false);
  // In-person events and hackathons get a clickable location that opens a map with directions.
  const mappable =
    (opp.category === "events" || opp.category === "hackathons") &&
    !opp.is_remote &&
    !!opp.location &&
    !NOT_A_PLACE.test(opp.location.trim()) &&
    !/\b(online|remote|virtual)\b/i.test(opp.location);
  const kind = displayCategory(opp);
  const timing = opportunityTiming(opp);
  const chips = opportunityChips(opp);
  const look = STATUS[timing.tone];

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

  const openInChatbot = () => {
    openWithOpportunity(opp, {
      autoAnalyze: true,
      status,
      onStatusChange: (next) => {
        void setSaved(next);
      },
    });
  };

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 140, damping: 20, delay: Math.min(index, 12) * 0.035 }}
      className="group relative isolate flex flex-col overflow-hidden rounded-[1.5rem] border border-border bg-surface px-5 pb-5 pt-11 shadow-[0_1px_2px_oklch(0.2_0.01_260/0.05),0_10px_24px_-18px_oklch(0.2_0.01_260/0.22)] transition-[border-color,box-shadow] duration-300 hover:border-border-strong hover:shadow-[0_2px_4px_oklch(0.2_0.01_260/0.06),0_18px_36px_-18px_oklch(0.2_0.01_260/0.3)] dark:shadow-[0_1px_2px_oklch(0_0_0/0.35),0_12px_28px_-18px_oklch(0_0_0/0.7)] dark:hover:shadow-[0_2px_4px_oklch(0_0_0/0.4),0_20px_40px_-18px_oklch(0_0_0/0.8)]"
    >
      {/*
        Card shading: a faint wash of the theme's accent green from the top-right corner and a
        very light, transparent dark shade deepening toward the bottom. Both sit under all
        content and are barely there, so the card keeps the site's clean surface.
      */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-20 bg-[radial-gradient(130%_85%_at_100%_0%,color-mix(in_oklch,var(--accent)_9%,transparent),transparent_62%)] opacity-90 transition-opacity duration-500 group-hover:opacity-100 dark:bg-[radial-gradient(130%_85%_at_100%_0%,color-mix(in_oklch,var(--accent)_12%,transparent),transparent_62%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-20 bg-[linear-gradient(to_bottom,transparent_35%,oklch(0.15_0.01_260/0.035))] dark:bg-[linear-gradient(to_bottom,transparent_35%,oklch(0_0_0/0.22))]"
      />
      {/*
        Faint watermark of the opportunity's kind (graduation cap for scholarships, books for
        courses, trophy for contests, ...), chosen from its category so every new listing gets
        the right one. Drawn in the text colour at low opacity so it follows light/dark mode,
        fades out before the text, and warms to the accent on hover like the landing cards.
      */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-8 top-4 -z-10 w-[200px] text-fg opacity-[0.09] transition-[color,opacity] duration-500 ease-out [mask-image:radial-gradient(circle_at_85%_25%,#000_40%,transparent_78%)] group-hover:text-accent group-hover:opacity-[0.2] dark:opacity-[0.12] dark:group-hover:opacity-[0.26]"
      >
        <CategoryArt category={kind} />
      </div>
      {/*
        Corner tag: what kind of opportunity this is, from its category (hover for the full
        description). A translucent frosted shade, the icon in a soft accent chip, and the
        name in the theme's deeper green.
      */}
      <span
        title={CATEGORY_META[kind].blurb}
        className="absolute right-0 top-0 z-10 inline-flex max-w-[78%] items-center gap-2 rounded-bl-2xl border-b border-l border-border/80 bg-surface/70 py-1 pl-1.5 pr-4 text-[11px] leading-none text-fg-muted shadow-[0_6px_16px_-12px_oklch(0.15_0.01_260/0.45)] backdrop-blur-md"
      >
        <span className="grid size-[22px] shrink-0 place-items-center rounded-lg bg-accent-soft">
          <CategoryIcon category={kind} weight="bold" className="size-3 text-accent-ink" />
        </span>
        <span className="font-semibold text-accent-ink">{CATEGORY_META[kind].short}</span>
        <span aria-hidden className="text-fg-subtle">·</span>
        <span className="truncate">{CATEGORY_META[kind].tagline}</span>
      </span>
      <div className="flex items-start gap-3.5">
        <OpportunityLogo opp={opp} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-xs text-fg-subtle">
            <span className="truncate">{opp.organization}</span>
          </div>
          <h3 className="mt-0.5 line-clamp-2 min-h-[2.75em] text-[15px] font-semibold leading-snug tracking-tight">
            <button type="button" onClick={openInChatbot} className="text-left after:absolute after:inset-0 after:content-['']">
              {opp.title}
            </button>
          </h3>
        </div>
        {typeof opp.score === "number" && <ScoreRing score={opp.score} size={42} />}
      </div>

      <div className="mt-3 flex min-h-6 flex-wrap items-center gap-1.5">
        {opp.location && mappable && (
          <button
            type="button"
            onClick={() => setMapOpen(true)}
            title="See where it is and how to get there"
            className="group/loc relative z-10 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-accent-soft px-2 py-0.5 text-[11.5px] font-medium leading-5 text-accent-ink ring-1 ring-transparent transition-[box-shadow,transform] hover:ring-accent/40 active:scale-[0.97]"
          >
            <MapPin size={11} weight="fill" />
            <span className="underline decoration-accent/40 decoration-dotted underline-offset-2 group-hover/loc:decoration-accent">
              {opp.location.length > 28 ? opp.location.slice(0, 27) + "…" : opp.location}
            </span>
          </button>
        )}
        {opp.location && !mappable && (
          <Badge>
            <MapPin size={11} /> {opp.location.length > 28 ? opp.location.slice(0, 27) + "…" : opp.location}
          </Badge>
        )}
        {opp.is_remote && !/remote|online/i.test(opp.location ?? "") && <Badge>Remote</Badge>}
      </div>

      {/* Schedule: calendar tile + three aligned lines (date that matters, times, countdown) */}
      <div className="mt-3 rounded-xl border border-border bg-[color-mix(in_oklch,var(--surface-2)_40%,var(--surface))] p-3">
        <div className="flex items-start gap-3">
          <CalendarTile tile={timing.tile} />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 truncate text-[13.5px] font-semibold leading-5 tracking-tight tabular-nums" title={timing.primary}>
                {timing.primary}
              </p>
              {/* Undated tiles already carry the label, so the pill would only repeat it. */}
              {timing.tile.kind === "date" && (
                <span
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-px text-[10px] font-medium uppercase leading-4 tracking-wide",
                    look.pill,
                  )}
                >
                  {timing.tone === "live" && <span className="size-1.5 animate-pulse rounded-full bg-current" />}
                  {timing.status}
                </span>
              )}
            </div>
            {timing.secondary && <p className="mt-0.5 text-[12px] leading-[18px] text-fg-muted tabular-nums">{timing.secondary}</p>}
            {timing.countdown && (
              <p suppressHydrationWarning className={cn("mt-0.5 text-[12px] font-medium leading-[18px] tabular-nums", look.countdown)}>
                {timing.countdown}
              </p>
            )}
          </div>
        </div>
        {timing.progress != null && (
          <div className="mt-2.5 h-[3px] overflow-hidden rounded-full bg-border" aria-hidden>
            <div
              suppressHydrationWarning
              className={cn("h-full rounded-full", look.bar)}
              style={{ width: `${Math.max(4, Math.round(timing.progress * 100))}%` }}
            />
          </div>
        )}
      </div>

      {chips.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <Badge key={c.kind} tone={c.tone === "accent" ? "accent" : c.tone === "muted" ? "outline" : "neutral"} className="max-w-full">
              {c.kind === "reward" ? <Coins size={11} className="shrink-0" /> : <Tag size={11} className="shrink-0" />}
              <span className="truncate" title={`${c.label}: ${c.text}`}>
                {c.text}
              </span>
            </Badge>
          ))}
        </div>
      )}

      {opp.reasons && opp.reasons.length > 0 && (
        <p className="mt-3 line-clamp-1 text-xs text-fg-muted">
          <span className="text-accent-ink">●</span> {opp.reasons[0]}
        </p>
      )}

      {/* Spacer: keeps the action bar at the bottom so cards in a row line up */}
      <div aria-hidden className="min-h-4 flex-1" />
      <div className="relative z-10 flex items-center gap-1.5 border-t border-border pt-3.5">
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
          {status ? "Saved" : "Save"}
        </button>
        {status && (
          <button
            type="button"
            onClick={() => setSaved(status === "applied" ? "saved" : "applied")}
            aria-pressed={status === "applied"}
            title={status === "applied" ? "Unmark applied" : "Mark as applied"}
            className={cn(
              "inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors active:scale-95",
              status === "applied"
                ? "bg-emerald-600/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300"
                : "text-fg-muted hover:bg-surface-2 hover:text-fg",
            )}
          >
            <CheckCircle size={14} weight={status === "applied" ? "fill" : "regular"} />
            {status === "applied" ? "Applied" : "Mark applied"}
          </button>
        )}
        <button
          type="button"
          onClick={openInChatbot}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-fg-muted transition-colors hover:bg-accent-soft/50 hover:text-accent-ink active:scale-95"
        >
          <ChatCircleDots size={14} /> Ask AI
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
      {mapOpen && opp.location && (
        <LocationMapDialog title={opp.title} location={opp.location} organization={opp.organization} onClose={() => setMapOpen(false)} />
      )}
    </motion.article>
  );
}

