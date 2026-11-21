"use client";

import {
  ArrowClockwise,
  ArrowsInSimple,
  ArrowsOutSimple,
  ArrowSquareOut,
  ArrowUp,
  ChatCircleDots,
  Check,
  Copy,
  Robot,
  Stop,
  Trash,
  X,
} from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { CardOpportunity } from "./opportunity-card";

export type ChatEntry = {
  id: string;
  role: "user" | "assistant";
  content: string;
  hidden?: boolean;
};

const GENERAL_PROMPTS = [
  "Which opportunities match my profile best right now?",
  "What skill gaps should I focus on closing next?",
  "Give me a 2-week plan to strengthen my profile",
];

const OPPORTUNITY_PROMPTS = [
  "What are my biggest gaps for this?",
  "Draft a tailored pitch or application note",
  "Give me a step-by-step prep plan",
];

// ---------------------------------------------------------------------------
// Window size (tablet and desktop). The assistant opens as a phone-sized window in the
// bottom-right corner. Drag the grip on its top-left corner to change width and height
// together, use the arrow keys on the grip, or the expand/compact button in the header.
// The chosen size is remembered. Phones always get the full screen.
type Size = { w: number; h: number };
const SIZE_KEY = "wf-assistant-size";
const MIN: Size = { w: 360, h: 440 };
const GAP = 12; // distance from the screen edges, same as the sidebar and top bar
const maxSize = (): Size => ({ w: Math.max(MIN.w, window.innerWidth - GAP * 2), h: Math.max(MIN.h, window.innerHeight - GAP * 2) });
const compactSize = (): Size => clampSize({ w: 400, h: 720 });
const expandedSize = (): Size => clampSize({ w: Math.min(880, maxSize().w), h: maxSize().h });
function clampSize(s: Size): Size {
  const max = maxSize();
  return { w: Math.round(Math.min(Math.max(s.w, MIN.w), max.w)), h: Math.round(Math.min(Math.max(s.h, MIN.h), max.h)) };
}

function usePanelSize(open: boolean) {
  const panelRef = useRef<HTMLElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState<Size | null>(null); // null until the browser is known
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!open) return;
    let saved: Size | null = null;
    try {
      saved = JSON.parse(localStorage.getItem(SIZE_KEY) ?? "null");
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only storage, read when the panel opens
    setSize(clampSize(saved?.w && saved?.h ? saved : compactSize()));
    const onResize = () => setSize((s) => (s ? clampSize(s) : s));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [open]);

  const commit = useCallback((next: Size) => {
    const s = clampSize(next);
    setSize(s);
    try {
      localStorage.setItem(SIZE_KEY, JSON.stringify(s));
    } catch {}
  }, []);

  // Dragging writes straight to the panel's CSS variables once per frame (no React re-render
  // of the conversation), so resizing stays smooth even with long chats.
  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = panelRef.current;
    if (e.button !== 0 || !el) return;
    e.preventDefault();
    const grip = e.currentTarget;
    grip.setPointerCapture(e.pointerId);
    const rect = el.getBoundingClientRect();
    const start = { x: e.clientX, y: e.clientY, w: rect.width, h: rect.height };
    let next: Size = { w: rect.width, h: rect.height };
    let frame = 0;
    setDragging(true);
    document.body.style.cursor = "nwse-resize";
    document.body.style.userSelect = "none";
    const paint = () => {
      frame = 0;
      el.style.setProperty("--aw", `${next.w}px`);
      el.style.setProperty("--ah", `${next.h}px`);
      if (labelRef.current) labelRef.current.textContent = `${next.w} × ${next.h}`;
    };
    const move = (ev: PointerEvent) => {
      next = clampSize({ w: start.w + (start.x - ev.clientX), h: start.h + (start.y - ev.clientY) });
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const end = () => {
      cancelAnimationFrame(frame);
      grip.removeEventListener("pointermove", move);
      grip.removeEventListener("pointerup", end);
      grip.removeEventListener("pointercancel", end);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      setDragging(false);
      commit(next);
    };
    grip.addEventListener("pointermove", move);
    grip.addEventListener("pointerup", end);
    grip.addEventListener("pointercancel", end);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const s = size ?? compactSize();
    const step = e.shiftKey ? 120 : 40;
    const delta: Record<string, Partial<Size>> = {
      ArrowLeft: { w: s.w + step },
      ArrowRight: { w: s.w - step },
      ArrowUp: { h: s.h + step },
      ArrowDown: { h: s.h - step },
    };
    if (!delta[e.key]) return;
    e.preventDefault();
    commit({ ...s, ...delta[e.key] });
  };

  const isExpanded = size != null && size.w > compactSize().w + 40;
  const toggle = () => commit(isExpanded ? compactSize() : expandedSize());
  const reset = () => commit(compactSize());

  return { panelRef, labelRef, size, dragging, startDrag, onKeyDown, isExpanded, toggle, reset };
}

/** Corner grip: an arc that follows the panel's rounded corner and lights up green. */
function ResizeGrip({
  size,
  dragging,
  labelRef,
  onPointerDown,
  onKeyDown,
  onDoubleClick,
}: {
  size: Size | null;
  dragging: boolean;
  labelRef: React.Ref<HTMLSpanElement>;
  onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  onDoubleClick: () => void;
}) {
  return (
    <>
      <div
        role="slider"
        aria-label="Resize assistant window (arrow keys change width and height)"
        aria-valuemin={MIN.w}
        aria-valuenow={size?.w}
        aria-valuetext={size ? `${size.w} by ${size.h} pixels` : undefined}
        tabIndex={0}
        title="Drag to resize · double-click to reset"
        onPointerDown={onPointerDown}
        onKeyDown={onKeyDown}
        onDoubleClick={onDoubleClick}
        className="wf-grip peer absolute -left-3 -top-3 z-20 hidden size-9 cursor-nwse-resize touch-none rounded-full outline-none sm:block"
      />
      <svg
        aria-hidden
        width="40"
        height="40"
        className={cn(
          "pointer-events-none absolute left-0 top-0 z-10 hidden overflow-visible text-black/20 transition-colors duration-200 sm:block dark:text-white/25",
          "peer-hover:text-emerald-500 peer-focus-visible:text-emerald-500 dark:peer-hover:text-emerald-400 dark:peer-focus-visible:text-emerald-400",
          dragging && "text-emerald-500 dark:text-emerald-400",
        )}
      >
        <path d="M -2.07 17.06 A 32 32 0 0 1 17.06 -2.07" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      </svg>
      {dragging && (
        <span
          ref={labelRef}
          className="pointer-events-none absolute -top-3 left-8 z-20 hidden -translate-y-full whitespace-nowrap rounded-lg bg-[#0F172A] px-2 py-1 font-mono text-[11px] font-medium tabular-nums text-white shadow-lg sm:block dark:bg-white dark:text-[#111318]"
        >
          {size ? `${size.w} × ${size.h}` : ""}
        </span>
      )}
    </>
  );
}

/** Clean, XSS-safe Markdown renderer with sharp bold/heading contrast. */
function FormattedMessage({ content, streaming }: { content: string; streaming?: boolean }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  const renderInline = (text: string, keyPrefix: string): React.ReactNode[] => {
    const parts: React.ReactNode[] = [];
    const re = /(\[[^\]]+\]\(https?:\/\/[^)\s]+\)|\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
    let last = 0;
    let match: RegExpExecArray | null;
    let idx = 0;
    while ((match = re.exec(text)) !== null) {
      if (match.index > last) parts.push(text.slice(last, match.index));
      const token = match[0];
      if (token.startsWith("[")) {
        const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
        if (linkMatch) {
          parts.push(
            <a
              key={`${keyPrefix}-a-${idx++}`}
              href={linkMatch[2]}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-emerald-700 underline decoration-emerald-500/40 underline-offset-2 transition-colors hover:text-emerald-600 dark:text-emerald-400 dark:hover:text-emerald-300"
            >
              {linkMatch[1]}
            </a>,
          );
        } else {
          parts.push(token);
        }
      } else if (token.startsWith("**") && token.endsWith("**")) {
        parts.push(
          <strong key={`${keyPrefix}-b-${idx++}`} className="font-semibold text-[#0B1220] dark:text-white">
            {token.slice(2, -2)}
          </strong>,
        );
      } else if (token.startsWith("`") && token.endsWith("`")) {
        parts.push(
          <code
            key={`${keyPrefix}-c-${idx++}`}
            className="rounded-md bg-emerald-600/10 px-1.5 py-0.5 font-mono text-[12px] font-medium text-emerald-800 dark:bg-emerald-400/12 dark:text-emerald-300"
          >
            {token.slice(1, -1)}
          </code>,
        );
      } else if (token.startsWith("*") && token.endsWith("*")) {
        parts.push(
          <em key={`${keyPrefix}-i-${idx++}`} className="italic text-[#1E293B] dark:text-[#E2E8F0]">
            {token.slice(1, -1)}
          </em>,
        );
      }
      last = match.index + token.length;
    }
    if (last < text.length) parts.push(text.slice(last));
    return parts;
  };

  while (i < lines.length) {
    const line = lines[i]!.trim();
    if (!line) {
      i++;
      continue;
    }

    const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      blocks.push(
        <h4
          key={`h-${i}`}
          className="mt-3 text-[13.5px] font-bold tracking-tight text-[#0B1220] first:mt-0 dark:text-white"
        >
          {renderInline(headingMatch[1]!, `h-${i}`)}
        </h4>,
      );
      i++;
      continue;
    }

    if (/^[-*•]\s+/.test(line)) {
      const items: string[] = [];
      const start = i;
      while (i < lines.length && /^[-*•]\s+/.test(lines[i]!.trim())) {
        items.push(lines[i]!.trim().replace(/^[-*•]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul
          key={`ul-${start}`}
          className="my-1 space-y-1.5 pl-4 text-[13.5px] leading-[1.65] text-[#3B4454] list-disc marker:text-emerald-600 dark:text-[#C8D0DE] dark:marker:text-emerald-400"
        >
          {items.map((item, j) => (
            <li key={j}>{renderInline(item, `ul-${start}-${j}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      const start = i;
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i]!.trim())) {
        items.push(lines[i]!.trim().replace(/^\d+[.)]\s+/, ""));
        i++;
      }
      blocks.push(
        <ol
          key={`ol-${start}`}
          className="my-1 space-y-1.5 pl-4 text-[13.5px] leading-[1.65] text-[#3B4454] list-decimal marker:font-mono marker:text-[11px] marker:font-semibold marker:text-emerald-600 dark:text-[#C8D0DE] dark:marker:text-emerald-400"
        >
          {items.map((item, j) => (
            <li key={j}>{renderInline(item, `ol-${start}-${j}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    // Standalone bold subheading line (e.g. "**Fit Check:**")
    const isStandaloneBold = /^\*\*[^*]+\*\*:?$/.test(line);
    blocks.push(
      <p
        key={`p-${i}`}
        className={cn(
          "text-[13.5px] leading-[1.65]",
          isStandaloneBold
            ? "mt-2 font-bold text-[#0B1220] first:mt-0 dark:text-white"
            : "text-[#3B4454] dark:text-[#C8D0DE]",
        )}
      >
        {renderInline(line, `p-${i}`)}
      </p>,
    );
    i++;
  }

  return (
    <div className="grid gap-1.5">
      {blocks}
      {streaming && (
        <span
          className="mt-0.5 inline-block h-3.5 w-1.5 animate-pulse rounded-full bg-emerald-500"
          aria-hidden
        />
      )}
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  return (
    <button
      type="button"
      onClick={copy}
      aria-label="Copy response"
      style={{ outline: "none" }}
      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-[#64748B] opacity-0 transition-opacity hover:bg-[#E2E8F0]/70 hover:text-[#0F172A] group-hover/msg:opacity-100 focus:opacity-100 dark:text-[#8B95A7] dark:hover:bg-[#262C38] dark:hover:text-white"
    >
      {copied ? <Check size={12} className="text-emerald-600 dark:text-emerald-400" /> : <Copy size={12} />}
      <span>{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}

export function ChatbotPanel({
  open,
  onClose,
  firstName,
  opportunity,
  onClearOpportunity,
  messages,
  loading,
  streamingId,
  error,
  onSend,
  onStop,
  onRetry,
  onReset,
}: {
  open: boolean;
  onClose: () => void;
  firstName: string;
  opportunity: CardOpportunity | null;
  onClearOpportunity: () => void;
  messages: ChatEntry[];
  loading: boolean;
  streamingId: string | null;
  error: string | null;
  onSend: (text: string) => void;
  onStop: () => void;
  onRetry: () => void;
  onReset: () => void;
}) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pinnedBottomRef = useRef(true);
  const { panelRef, labelRef, size: panelSize, dragging, startDrag, onKeyDown: onGripKey, isExpanded, toggle: toggleSize, reset: resetSize } =
    usePanelSize(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    pinnedBottomRef.current = distFromBottom < 80;
  };

  const visibleMessages = messages.filter((m) => !m.hidden);
  const lastContentLen = visibleMessages[visibleMessages.length - 1]?.content.length ?? 0;

  useEffect(() => {
    if (!open || !pinnedBottomRef.current) return;
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [open, visibleMessages.length, lastContentLen, loading]);

  useEffect(() => {
    if (!open) return;
    pinnedBottomRef.current = true;
    const t = setTimeout(() => textareaRef.current?.focus(), 200);
    return () => clearTimeout(t);
  }, [open, opportunity?.id]);

  const submit = () => {
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    pinnedBottomRef.current = true;
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    onSend(trimmed);
  };

  const prompts = opportunity ? OPPORTUNITY_PROMPTS : GENERAL_PROMPTS;
  const showThinkingDots = loading && !streamingId;

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Wayfind Assistant">
          <motion.div
            className="absolute inset-0 bg-slate-950/25 backdrop-blur-[3px] dark:bg-black/55"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          {/* Phone: full screen. Larger screens: a phone-sized window in the bottom-right corner
              that the user can resize from its top-left corner. */}
          <motion.aside
            ref={panelRef}
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 340, damping: 32 }}
            style={
              panelSize
                ? ({ "--aw": `${panelSize.w}px`, "--ah": `${panelSize.h}px`, transformOrigin: "bottom right" } as React.CSSProperties)
                : { transformOrigin: "bottom right" }
            }
            className={cn(
              "absolute inset-0 flex flex-col bg-[#F3F5F8] shadow-[0_24px_70px_-20px_rgba(15,23,42,0.32)] dark:bg-[#111318] dark:shadow-[0_24px_70px_-20px_rgba(0,0,0,0.8)]",
              "sm:inset-auto sm:bottom-3 sm:right-3 sm:h-[var(--ah,min(720px,calc(100dvh-24px)))] sm:w-[var(--aw,400px)] sm:rounded-[1.75rem] sm:ring-1 sm:ring-black/[0.06] dark:sm:ring-white/[0.08]",
              // Animate size changes from the button or keys; follow the pointer exactly while dragging.
              !dragging && "sm:transition-[width,height] sm:duration-300 sm:ease-[cubic-bezier(0.22,1,0.36,1)]",
            )}
          >
            <ResizeGrip
              size={panelSize}
              dragging={dragging}
              labelRef={labelRef}
              onPointerDown={startDrag}
              onKeyDown={onGripKey}
              onDoubleClick={resetSize}
            />
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between px-5 pb-2 pt-4">
              <div className="flex items-center gap-2.5">
                <span className="grid size-8 place-items-center rounded-xl bg-emerald-600 text-white shadow-[0_2px_8px_-2px_rgba(5,150,105,0.45)]">
                  <Robot size={16} weight="fill" />
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[14px] font-semibold tracking-tight text-[#0B1220] dark:text-white">
                    Wayfind Assistant
                  </span>
                  <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
                </div>
              </div>
              <div className="flex items-center gap-1">
                {visibleMessages.length > 0 && (
                  <button
                    type="button"
                    onClick={onReset}
                    disabled={loading}
                    title="Clear conversation"
                    aria-label="Clear conversation"
                    style={{ outline: "none" }}
                    className="grid size-8 place-items-center rounded-xl text-[#64748B] transition-colors hover:bg-black/[0.05] hover:text-[#0B1220] disabled:opacity-40 dark:text-[#8B95A7] dark:hover:bg-white/[0.07] dark:hover:text-white"
                  >
                    <Trash size={14} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleSize}
                  title={isExpanded ? "Back to compact size" : "Expand"}
                  aria-label={isExpanded ? "Back to compact size" : "Expand assistant window"}
                  style={{ outline: "none" }}
                  className="hidden size-8 place-items-center rounded-xl text-[#64748B] transition-colors hover:bg-black/[0.05] hover:text-[#0B1220] dark:text-[#8B95A7] dark:hover:bg-white/[0.07] dark:hover:text-white sm:grid"
                >
                  {isExpanded ? <ArrowsInSimple size={15} /> : <ArrowsOutSimple size={15} />}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Wayfind Assistant"
                  style={{ outline: "none" }}
                  className="grid size-8 place-items-center rounded-xl text-[#64748B] transition-colors hover:bg-black/[0.05] hover:text-[#0B1220] dark:text-[#8B95A7] dark:hover:bg-white/[0.07] dark:hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Compact attached opportunity pill */}
            {opportunity && (
              <div className="shrink-0 px-4 pb-1 pt-1">
                <div className="flex items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2.5 shadow-[0_2px_8px_-3px_rgba(15,23,42,0.08)] dark:bg-[#1B1F28]">
                  {typeof opportunity.score === "number" && (
                    <span
                      className={cn(
                        "shrink-0 rounded-lg px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums",
                        opportunity.score >= 70
                          ? "bg-emerald-600/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300"
                          : "bg-[#EEF1F5] text-[#475569] dark:bg-[#262B38] dark:text-[#B5BDCB]",
                      )}
                    >
                      {opportunity.score}%
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold leading-tight text-[#0B1220] dark:text-white">
                      {opportunity.title}
                    </p>
                    {opportunity.organization && (
                      <p className="truncate text-[11px] text-[#64748B] dark:text-[#8B95A7]">
                        {opportunity.organization}
                      </p>
                    )}
                  </div>
                  <a
                    href={opportunity.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open listing"
                    aria-label="Open listing"
                    style={{ outline: "none" }}
                    className="grid size-7 shrink-0 place-items-center rounded-lg text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0B1220] dark:text-[#8B95A7] dark:hover:bg-[#262B38] dark:hover:text-white"
                  >
                    <ArrowSquareOut size={14} />
                  </a>
                  <button
                    type="button"
                    onClick={onClearOpportunity}
                    title="Switch to general chat"
                    aria-label="Remove attached listing"
                    style={{ outline: "none" }}
                    className="grid size-7 shrink-0 place-items-center rounded-lg text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0B1220] dark:text-[#8B95A7] dark:hover:bg-[#262B38] dark:hover:text-white"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>
            )}

            {/* Conversation area with clear visual separation between User Query & Assistant Answer */}
            <div
              ref={scrollRef}
              onScroll={handleScroll}
              className="flex-1 overflow-y-auto px-4 pb-4 pt-3 sm:px-5"
            >
              {visibleMessages.length === 0 && !loading ? (
                <div className="flex h-full flex-col justify-center pb-6">
                  <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-emerald-600/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                    <ChatCircleDots size={24} weight="duotone" />
                  </div>
                  <h3 className="mt-4 text-center text-[17px] font-semibold tracking-tight text-[#0B1220] dark:text-white">
                    Hi {firstName}
                  </h3>
                  <p className="mx-auto mt-1.5 max-w-[32ch] text-center text-[13px] leading-relaxed text-[#525E70] dark:text-[#94A0B4]">
                    Ask anything about your profile, or click any listing to compare your fit instantly.
                  </p>
                  <div className="mt-6 grid gap-2">
                    {prompts.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => onSend(p)}
                        style={{ outline: "none" }}
                        className="rounded-2xl bg-white px-4 py-3 text-left text-[13px] font-medium text-[#334155] shadow-[0_1px_3px_rgba(15,23,42,0.06)] transition-all hover:bg-emerald-50/70 hover:text-emerald-900 dark:bg-[#1A1E27] dark:text-[#CBD5E1] dark:hover:bg-[#222733] dark:hover:text-white"
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="grid gap-4">
                  {visibleMessages.map((m) => (
                    <div
                      key={m.id}
                      className={cn(
                        "group/msg flex flex-col",
                        m.role === "user" ? "items-end" : "items-start",
                      )}
                    >
                      {m.role === "user" ? (
                        /* Distinct Emerald User Query Bubble */
                        <div className="max-w-[82%] rounded-[1.25rem] rounded-br-sm bg-emerald-600 px-4 py-2.5 text-[13.5px] font-medium leading-relaxed text-white shadow-[0_3px_12px_-3px_rgba(5,150,105,0.4)] dark:bg-emerald-600">
                          {m.content}
                        </div>
                      ) : (
                        /* Distinct Elevated Crisp Surface for Assistant Answer */
                        <div className="w-full max-w-[96%]">
                          <div className="rounded-[1.25rem] rounded-tl-sm bg-white px-4 py-3.5 shadow-[0_1px_4px_rgba(15,23,42,0.06)] dark:bg-[#1B1F28] dark:shadow-[0_2px_10px_rgba(0,0,0,0.3)]">
                            <FormattedMessage
                              content={m.content}
                              streaming={streamingId === m.id}
                            />
                          </div>
                          {streamingId !== m.id && m.content && (
                            <div className="mt-1 flex items-center pl-1">
                              <CopyButton text={m.content} />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}

                  {showThinkingDots && (
                    <div className="inline-flex w-fit items-center gap-2.5 rounded-2xl rounded-tl-sm bg-white px-4 py-3 text-[13px] text-[#64748B] shadow-[0_1px_4px_rgba(15,23,42,0.06)] dark:bg-[#1B1F28] dark:text-[#8B95A7]">
                      <span className="flex gap-1" aria-hidden>
                        <span className="size-1.5 animate-bounce rounded-full bg-emerald-500 [animation-delay:0ms]" />
                        <span className="size-1.5 animate-bounce rounded-full bg-emerald-500 [animation-delay:150ms]" />
                        <span className="size-1.5 animate-bounce rounded-full bg-emerald-500 [animation-delay:300ms]" />
                      </span>
                      <span>{opportunity ? "Checking your fit…" : "Thinking…"}</span>
                    </div>
                  )}

                  {error && (
                    <div
                      role="alert"
                      className="flex items-center justify-between gap-3 rounded-2xl bg-red-500/10 px-4 py-3 text-[12.5px] text-red-600 dark:text-red-400"
                    >
                      <span>{error}</span>
                      <button
                        type="button"
                        onClick={onRetry}
                        style={{ outline: "none" }}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-red-500/15 px-2.5 py-1 font-medium transition-colors hover:bg-red-500/25"
                      >
                        <ArrowClockwise size={12} /> Retry
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Clean elevated chatbar — zero borders, zero focus rectangle */}
            <div className="shrink-0 bg-gradient-to-t from-[#F3F5F8] via-[#F3F5F8] to-transparent px-4 pb-4 pt-2 dark:from-[#111318] dark:via-[#111318]">
              {visibleMessages.length > 0 && !loading && (
                <div className="mb-2.5 flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
                  {prompts.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => onSend(p)}
                      style={{ outline: "none" }}
                      className="shrink-0 rounded-full bg-white px-3 py-1.5 text-[11.5px] font-medium text-[#475569] shadow-[0_1px_2px_rgba(15,23,42,0.06)] transition-colors hover:bg-emerald-50 hover:text-emerald-800 dark:bg-[#1B1F28] dark:text-[#A6B0C2] dark:hover:bg-[#242936] dark:hover:text-white"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-end gap-2.5 rounded-[1.5rem] bg-[#E5E9EF] px-4 py-2.5 shadow-[0_3px_14px_-4px_rgba(15,23,42,0.1)] transition-colors focus-within:bg-[#DFE4EC] dark:bg-[#1E232E] dark:shadow-[0_4px_18px_-4px_rgba(0,0,0,0.5)] dark:focus-within:bg-[#242A37]">
                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    e.target.style.height = "auto";
                    e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      submit();
                    }
                  }}
                  placeholder={opportunity ? "Ask about your fit, gaps, or next steps…" : "Ask Wayfind Assistant…"}
                  style={{ outline: "none", boxShadow: "none" }}
                  className="max-h-[120px] flex-1 resize-none border-0 bg-transparent py-1 text-[13.5px] leading-relaxed text-[#0B1220] placeholder:text-[#5B6576] dark:text-white dark:placeholder:text-[#8A94A6]"
                />
                {loading ? (
                  <button
                    type="button"
                    onClick={onStop}
                    aria-label="Stop generating"
                    title="Stop"
                    style={{ outline: "none" }}
                    className="grid size-8 shrink-0 place-items-center rounded-full bg-[#0F172A] text-white transition-transform hover:opacity-90 active:scale-95 dark:bg-white dark:text-[#111318]"
                  >
                    <Stop size={13} weight="fill" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={submit}
                    disabled={!input.trim()}
                    aria-label="Send message"
                    style={{ outline: "none" }}
                    className="grid size-8 shrink-0 place-items-center rounded-full bg-emerald-600 text-white shadow-[0_2px_8px_-2px_rgba(5,150,105,0.5)] transition-all hover:bg-emerald-500 active:scale-95 disabled:bg-emerald-600/35 disabled:text-white/80 disabled:shadow-none"
                  >
                    <ArrowUp size={15} weight="bold" />
                  </button>
                )}
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
