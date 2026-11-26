"use client";

// "How it works":
// - Desktop (md+ with sufficient height & motion enabled): an interactive pinned canvas walking
//   through 4 connected steps with step tabs and a "Skip" control.
// - Mobile (< md), short viewports, or prefers-reduced-motion: a compact, normally scrolling
//   single-step interactive walkthrough where ONE step is shown at a time with live animation
//   under explicit user control (step tabs, Prev/Next, and Play/Pause/Replay).

import { ArrowClockwise, ArrowDown, ArrowRight, BellRinging, CaretLeft, CaretRight, Check, FileText, MapPin, Pause, Play, Sparkle } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { SectionHeading } from "@/components/landing/section-heading";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// World layout (canvas units — balanced ~2.6:1 flow matched to the desktop canvas window)
// ---------------------------------------------------------------------------
const W = 1520;
const H = 580;
const NW = 336;
const NH = 244;

type Node = { x: number; y: number; n: string; title: string; tab: string; caption: string };

const NODES: Node[] = [
  {
    x: 28, y: 76, n: "01", title: "Sign up", tab: "Sign up",
    caption: "Email, Google or GitHub. It takes under a minute and you can start on the free plan.",
  },
  {
    x: 406, y: 256, n: "02", title: "Add your resume", tab: "Resume",
    caption: "Upload a PDF or Word file and Gemini fills in your skills, education and level. No resume? Answer a few questions instead.",
  },
  {
    x: 784, y: 76, n: "03", title: "Get matched", tab: "Match",
    caption: "Every listing gets a 0–100 score from your skills, categories, location and deadline. Students never see senior roles.",
  },
  {
    x: 1162, y: 256, n: "04", title: "Get alerts", tab: "Alerts",
    caption: "We sync every source once a day. When something new scores 70 or above for you, it lands in your notifications.",
  },
];

const NOTES = [
  { x: 86, y: 378, r: -3, text: "No resume? Answer 5 quick questions" },
  { x: 468, y: 122, r: 2.5, text: "PDF, DOC or DOCX" },
  { x: 844, y: 378, r: -2.5, text: "Students never see senior roles" },
  { x: 1222, y: 122, r: 3, text: "Hackathons near you, too" },
];

// ---------------------------------------------------------------------------
// Timeline (fractions of the pinned scroll)
// ---------------------------------------------------------------------------
const INTRO = 0.06;
const STEP = 0.2;
const TRAVEL = 0.06;
const OUTRO = INTRO + NODES.length * STEP; // 0.86
const BACK = 0.07;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const stepStart = (i: number) => INTRO + i * STEP;
const localT = (p: number, i: number) => clamp((p - stepStart(i) - TRAVEL) / (STEP - TRAVEL));

type Cam = { cx: number; cy: number; z: number };

function overview(vw: number, vh: number): Cam {
  return { cx: W / 2, cy: H / 2, z: Math.min(vw / W, vh / H) * 0.97 };
}

function focus(i: number, vw: number, vh: number): Cam {
  const wide = vw >= 700;
  const node = NODES[i];
  const z = Math.min(1.65, (vh * (wide ? 0.68 : 0.52)) / NH, (vw * (wide ? 0.45 : 0.86)) / NW);
  const sx = wide ? vw * 0.65 : vw / 2;
  const sy = wide ? vh * 0.48 : vh * 0.34;
  return { cx: node.x + NW / 2 - (sx - vw / 2) / z, cy: node.y + NH / 2 - (sy - vh / 2) / z, z };
}

function mix(a: Cam, b: Cam, t: number): Cam {
  const e = ease(clamp(t));
  return { cx: lerp(a.cx, b.cx, e), cy: lerp(a.cy, b.cy, e), z: Math.exp(lerp(Math.log(a.z), Math.log(b.z), e)) };
}

function camAt(p: number, vw: number, vh: number): Cam {
  const ov = overview(vw, vh);
  if (p < INTRO) return ov;
  if (p >= OUTRO) return mix(focus(NODES.length - 1, vw, vh), ov, (p - OUTRO) / BACK);
  const i = Math.min(NODES.length - 1, Math.floor((p - INTRO) / STEP));
  const from = i === 0 ? ov : focus(i - 1, vw, vh);
  return mix(from, focus(i, vw, vh), (p - stepStart(i)) / TRAVEL);
}

function wirePath(a: Node, b: Node) {
  const x1 = a.x + NW;
  const y1 = a.y + 26;
  const x2 = b.x;
  const y2 = b.y + 26;
  const k = Math.max(60, Math.abs(x2 - x1) * 0.9);
  return `M ${x1} ${y1} C ${x1 + k} ${y1}, ${x2 - k} ${y2}, ${x2} ${y2}`;
}

function useInteractiveCanvas() {
  const reduced = useReducedMotion();
  const isDesktop = useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(min-width: 768px)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(min-width: 768px)").matches,
    () => false,
  );
  return isDesktop && !reduced;
}

function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export function HowItWorksCanvas({ signedIn = false }: { signedIn?: boolean }) {
  const interactive = useInteractiveCanvas();
  const reduced = useReducedMotion();

  return (
    <section id="how" aria-labelledby="how-title" className="scroll-mt-20">
      <div className="px-4 pt-4 sm:px-6 md:pt-6 lg:px-10 xl:px-14">
        <SectionHeading
          id="how-title"
          eyebrow="How it works"
          title={
            <>
              {"Four steps from sign-up to".split(" ").map((w, i) => (
                <Word key={i} i={i} reduced={!!reduced}>{w}</Word>
              ))}
              <Word i={5} reduced={!!reduced} className="text-accent">your first match.</Word>
            </>
          }
          subtitle={
            interactive
              ? "Scroll inside the canvas box to move through steps, or click any step below."
              : "Tap through the four steps or press Play to watch each preview."
          }
        />
        <div className="mt-4 flex justify-center">
          <a
            href="#categories"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("categories");
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-xs font-medium text-fg-muted transition-colors hover:border-border-strong hover:text-fg"
          >
            Skip to categories <ArrowDown size={13} aria-hidden="true" />
          </a>
        </div>
      </div>

      {interactive ? <DesktopCanvas signedIn={signedIn} /> : <CompactSteps signedIn={signedIn} reduced={!!reduced} />}
    </section>
  );
}

/**
 * Compact, normally scrolling interactive walkthrough for phones, short viewports,
 * and reduced-motion users. Shows ONE focused step at a time with live animation
 * controlled explicitly by the user (step tabs, Prev/Next, and Play/Pause/Replay).
 */
function CompactSteps({ signedIn, reduced }: { signedIn: boolean; reduced: boolean }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const hasAutoPlayedRef = useRef(false);
  const [active, setActive] = useState(0);
  const [t, setT] = useState(0);
  const [mode, setMode] = useState<"idle" | "step" | "tour">("idle");

  // Play Step 1 once when the section first enters view (skipped under reduced motion).
  useEffect(() => {
    if (reduced || hasAutoPlayedRef.current) return;
    const el = cardRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && !hasAutoPlayedRef.current) {
          hasAutoPlayedRef.current = true;
          setT(0);
          setMode("step");
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reduced]);

  // Drive step animation smoothly under user control.
  useEffect(() => {
    if (reduced || mode === "idle") return;
    const STEP_MS = 2300;
    const HOLD_MS = 750;
    const startT = t >= 1 ? 0 : t;
    const remainingMs = Math.max(200, (1 - startT) * STEP_MS);
    let raf = 0;
    let holdTimer: ReturnType<typeof setTimeout> | null = null;
    const startTime = performance.now();

    const tick = (now: number) => {
      const progress = clamp((now - startTime) / remainingMs);
      const nextT = startT + (1 - startT) * progress;
      setT(nextT);
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      } else if (mode === "tour" && active < NODES.length - 1) {
        holdTimer = setTimeout(() => {
          setActive((cur) => cur + 1);
          setT(0);
        }, HOLD_MS);
      } else {
        setMode("idle");
      }
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      if (holdTimer) clearTimeout(holdTimer);
    };
    // Intentionally only re-run when playback mode, active step, or reduced preference changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, active, reduced]);

  const displayT = reduced ? 1 : t;
  const node = NODES[active]!;
  const isPlaying = !reduced && mode !== "idle";
  const isDone = displayT >= 0.99;

  const selectStep = (i: number) => {
    hasAutoPlayedRef.current = true;
    setActive(i);
    setT(reduced ? 1 : 0);
    setMode(reduced ? "idle" : "step");
  };

  const togglePlayback = () => {
    if (reduced) return;
    hasAutoPlayedRef.current = true;
    if (isPlaying) {
      setMode("idle");
      return;
    }
    if (isDone && active === NODES.length - 1) {
      setActive(0);
      setT(0);
    } else if (isDone) {
      setT(0);
    }
    setMode("tour");
  };

  const replayStep = () => {
    if (reduced) return;
    hasAutoPlayedRef.current = true;
    setT(0);
    setMode("step");
  };

  return (
    <div ref={cardRef} className="mx-auto mt-6 w-full max-w-2xl px-4 pb-10 sm:px-6 md:mt-8 md:pb-14">
      <div className="overflow-hidden rounded-[1.5rem] border border-border bg-surface shadow-[var(--shadow)]">
        {/* Step selector tabs */}
        <div
          role="tablist"
          aria-label="How it works steps"
          className="grid grid-cols-4 gap-1 border-b border-border bg-bg-subtle/60 p-1.5"
        >
          {NODES.map((n, i) => {
            const on = i === active;
            const passed = i < active;
            return (
              <button
                key={n.n}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls={`how-panel-${n.n}`}
                onClick={() => selectStep(i)}
                className={cn(
                  "relative flex min-h-[44px] min-w-0 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-xl px-1.5 py-1.5 text-[11.5px] font-medium leading-tight transition-colors",
                  on
                    ? "bg-surface text-fg shadow-xs ring-1 ring-border"
                    : "text-fg-muted hover:bg-surface/60 hover:text-fg",
                )}
              >
                <span className={cn("font-mono text-[10px] font-semibold", on || passed ? "text-accent-ink" : "text-fg-subtle")}>
                  {n.n}
                </span>
                <span className="max-w-full truncate">{n.tab}</span>
                {on && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-2 bottom-0 h-[2px] origin-left rounded-full bg-accent"
                    style={{ transform: `scaleX(${displayT})` }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Single focused step stage */}
        <div id={`how-panel-${node.n}`} role="tabpanel" className="p-4 sm:p-5">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={node.n}
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-accent-soft px-2 py-0.5 font-mono text-[11px] font-semibold text-accent-ink">
                    {node.n} / 0{NODES.length}
                  </span>
                  <h3 className="text-lg font-semibold tracking-tight">{node.title}</h3>
                </div>
                {!reduced && isDone && (
                  <button
                    type="button"
                    onClick={replayStep}
                    aria-label={`Replay step ${active + 1}`}
                    className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
                  >
                    <ArrowClockwise size={13} aria-hidden="true" />
                    <span>Replay</span>
                  </button>
                )}
              </div>
              <p className="mt-2 text-sm leading-relaxed text-fg-muted">{node.caption}</p>

              {/* Animated preview canvas */}
              <div
                className="relative mt-4 flex min-h-[222px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-border bg-bg-subtle p-3 sm:p-4"
                style={{
                  backgroundImage: "radial-gradient(var(--border-strong) 1px, transparent 1.2px)",
                  backgroundSize: "18px 18px",
                }}
              >
                <div className="relative w-full max-w-[340px] rounded-xl border border-border bg-surface p-3.5 shadow-[var(--shadow)]">
                  {active === 0 && <SignUpBody t={displayT} />}
                  {active === 1 && <ResumeBody t={displayT} />}
                  {active === 2 && <MatchBody t={displayT} />}
                  {active === 3 && <AlertsBody t={displayT} />}
                </div>
                {NOTES[active] && active !== 3 && (
                  <span className="mt-3 inline-flex items-center rounded-full bg-accent-soft px-3 py-1 text-[11px] font-medium text-accent-ink">
                    {NOTES[active].text}
                  </span>
                )}
              </div>
            </motion.div>
          </AnimatePresence>

          {/* User controls bar — always one clean horizontal row */}
          <div className="mt-4 flex flex-nowrap items-center justify-between gap-2 border-t border-border pt-3.5">
            {!reduced ? (
              <button
                type="button"
                onClick={togglePlayback}
                aria-label={isPlaying ? "Pause walkthrough animation" : "Play walkthrough animation"}
                className={cn(
                  "inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-semibold transition-colors",
                  isPlaying
                    ? "bg-accent-soft text-accent-ink ring-1 ring-accent/30"
                    : "bg-fg text-bg hover:bg-fg/90",
                )}
              >
                {isPlaying ? <Pause size={13} weight="fill" aria-hidden="true" /> : <Play size={13} weight="fill" aria-hidden="true" />}
                <span>{isPlaying ? "Pause" : active === NODES.length - 1 && isDone ? "Replay" : "Play"}</span>
              </button>
            ) : (
              <span className="font-mono text-[11px] tabular-nums text-fg-subtle">
                {active + 1} / {NODES.length}
              </span>
            )}

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                disabled={active === 0}
                onClick={() => selectStep(active - 1)}
                aria-label="Previous step"
                className="inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-border bg-surface px-2.5 text-xs font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg disabled:pointer-events-none disabled:opacity-40"
              >
                <CaretLeft size={13} weight="bold" aria-hidden="true" />
                <span>Prev</span>
              </button>
              {active < NODES.length - 1 ? (
                <button
                  type="button"
                  onClick={() => selectStep(active + 1)}
                  aria-label="Next step"
                  className="inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-border bg-surface px-3 text-xs font-medium text-fg transition-colors hover:bg-surface-2"
                >
                  <span>Next</span>
                  <CaretRight size={13} weight="bold" aria-hidden="true" />
                </button>
              ) : (
                <Link
                  href={signedIn ? "/dashboard" : "/signup"}
                  className="inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-accent px-3 text-xs font-semibold text-accent-fg shadow-[0_8px_20px_-10px_var(--accent)] transition-transform active:scale-[0.98]"
                >
                  <span>{signedIn ? "Open feed" : "Get started"}</span>
                  <ArrowRight size={13} weight="bold" aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Desktop interactive canvas (moves through steps when scrolling with cursor inside the box). */
function DesktopCanvas({ signedIn }: { signedIn: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const [p, setP] = useState(0.04);
  const [size, setSize] = useState({ vw: 1400, vh: 480 });
  const targetP = useRef(0.04);
  const currentP = useRef(0.04);
  const rafId = useRef<number | null>(null);

  useEffect(() => {
    const el = viewRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ vw: e.contentRect.width, vh: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const animateTo = (val: number) => {
    targetP.current = clamp(val, 0, 1);
    if (rafId.current === null) {
      const step = () => {
        const diff = targetP.current - currentP.current;
        if (Math.abs(diff) < 0.002) {
          currentP.current = targetP.current;
          setP(targetP.current);
          rafId.current = null;
          return;
        }
        // Speedy, snappy animation response
        currentP.current += diff * 0.32;
        setP(currentP.current);
        rafId.current = requestAnimationFrame(step);
      };
      rafId.current = requestAnimationFrame(step);
    }
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      // Ignore mostly-horizontal swipes
      if (Math.abs(e.deltaY) < Math.abs(e.deltaX) * 0.6) return;

      const dir = Math.sign(e.deltaY);

      // If at beginning and scrolling up, allow normal page scroll
      if (targetP.current <= 0.06 && dir < 0) return;
      // If at end and scrolling down, allow normal page scroll
      if (targetP.current >= 0.94 && dir > 0) return;

      // Cursor is inside the animation box: prevent page scroll and step forward/backward!
      e.preventDefault();

      // Speedy, responsive delta: 1 wheel click advances ~0.20 (one full step!)
      const delta = e.deltaY * 0.0022;
      animateTo(targetP.current + delta);
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
      if (rafId.current !== null) cancelAnimationFrame(rafId.current);
    };
  }, []);

  const { vw, vh } = size;
  const cam = camAt(p, vw, vh);
  const tx = vw / 2 - cam.cx * cam.z;
  const ty = vh / 2 - cam.cy * cam.z;
  const active = p < INTRO ? 0 : Math.min(NODES.length - 1, Math.floor((p - INTRO) / STEP));
  const inStep = p >= INTRO && p < OUTRO;
  const captionOpacity =
    p < INTRO ? 0 : clamp((p - stepStart(active) - TRAVEL * 0.4) / (TRAVEL * 0.6)) * (1 - clamp((p - OUTRO) / 0.03));
  const end = clamp((p - (OUTRO + BACK * 0.6)) / 0.05);

  const STEP_TARGETS = [0.12, 0.32, 0.52, 0.72, 0.95];
  const goTo = (i: number) => {
    animateTo(STEP_TARGETS[clamp(i, 0, STEP_TARGETS.length - 1)]);
  };
  const prevStep = () => {
    if (p >= INTRO && active === 0) {
      animateTo(0.04);
      return;
    }
    const prevIdx = Math.max(0, active - 1);
    goTo(prevIdx);
  };
  const nextStep = () => {
    if (p < INTRO) {
      goTo(0);
      return;
    }
    const nextIdx = Math.min(STEP_TARGETS.length - 1, active + 1);
    goTo(nextIdx);
  };

  // Minimap
  const MM_W = 180;
  const mm = MM_W / W;
  const MM_H = H * mm;
  const view = {
    x: clamp((-tx / cam.z) * mm, 0, MM_W),
    y: clamp((-ty / cam.z) * mm, 0, MM_H),
    w: (vw / cam.z) * mm,
    h: (vh / cam.z) * mm,
  };

  return (
    <div className="relative mt-6 px-4 pb-10 sm:px-6 lg:px-10 xl:px-14">
      <div
        ref={containerRef}
        className="mx-auto flex h-[520px] w-full max-w-[1360px] flex-col overflow-hidden rounded-[22px] border border-border bg-surface shadow-[var(--shadow)] md:h-[580px] lg:h-[630px]"
      >
        {/* Window bar */}
        <div className="flex h-11 shrink-0 items-center gap-3 border-b border-border px-4 text-xs">
          <span className="flex gap-1.5" aria-hidden="true">
            <i className="size-2.5 rounded-full bg-border-strong" />
            <i className="size-2.5 rounded-full bg-border-strong" />
            <i className="size-2.5 rounded-full bg-border-strong" />
          </span>
          <span className="font-medium text-fg-muted">wayfind-flow.canvas</span>

          <span className="hidden items-center gap-1.5 rounded-full border border-border bg-bg-subtle px-2.5 py-0.5 text-[11px] text-fg-muted md:inline-flex">
            Scroll inside box to move steps
          </span>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={prevStep}
              aria-label="Previous step"
              disabled={p <= 0.08}
              className="inline-flex size-6 items-center justify-center rounded-md border border-border bg-bg-subtle text-fg-muted transition-colors hover:border-border-strong hover:text-fg disabled:opacity-40"
            >
              <CaretLeft size={12} weight="bold" />
            </button>
            <span className="font-medium text-fg-muted" aria-live="polite">
              {p < INTRO ? "Overview" : `Step ${active + 1} of ${NODES.length}`}
            </span>
            <button
              type="button"
              onClick={nextStep}
              aria-label="Next step"
              disabled={p >= 0.9}
              className="inline-flex size-6 items-center justify-center rounded-md border border-border bg-bg-subtle text-fg-muted transition-colors hover:border-border-strong hover:text-fg disabled:opacity-40"
            >
              <CaretRight size={12} weight="bold" />
            </button>
            <span className="rounded-full bg-surface-2 px-2 py-0.5 font-mono tabular-nums text-fg-subtle">
              {Math.round(cam.z * 100)}%
            </span>
          </div>
        </div>

        {/* Canvas */}
        <div
          ref={viewRef}
          className="relative min-h-0 flex-1 overflow-hidden bg-bg-subtle"
          style={{
            backgroundImage: "radial-gradient(var(--border-strong) 1px, transparent 1.2px)",
            backgroundSize: `${Math.max(14, 22 * cam.z)}px ${Math.max(14, 22 * cam.z)}px`,
            backgroundPosition: `${tx}px ${ty}px`,
          }}
        >
          <div
            className="absolute left-0 top-0 origin-top-left will-change-transform"
            style={{
              width: W,
              height: H,
              transform: `translate3d(${tx}px, ${ty}px, 0) scale(${cam.z})`,
            }}
          >
            <svg className="absolute inset-0 overflow-visible" width={W} height={H} aria-hidden="true">
              {NODES.slice(0, -1).map((a, k) => {
                const b = NODES[k + 1];
                const d = wirePath(a, b);
                const lit = p < INTRO ? 0.35 : clamp((p - stepStart(k + 1)) / TRAVEL);
                return (
                  <g key={k}>
                    <path d={d} fill="none" stroke="var(--border-strong)" strokeWidth={1.75} strokeDasharray={end > 0 ? "5 6" : undefined} />
                    <path
                      d={d}
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      pathLength={1}
                      strokeDasharray="1 1"
                      strokeDashoffset={1 - lit}
                    />
                    <Port x={a.x + NW} y={a.y + 26} on={lit > 0} />
                    <Port x={b.x} y={b.y + 26} on={lit >= 1} />
                  </g>
                );
              })}
            </svg>

            <span className="absolute text-lg font-semibold text-fg-subtle/65" style={{ left: 32, top: 30 }}>
              #wayfind-flow
            </span>

            {NOTES.map((n, i) => (
              <Sticky key={i} {...n} dim={end} />
            ))}

            {NODES.map((node, i) => {
              const cardT = p < INTRO ? 0.88 : localT(p, i);
              return (
                <NodeCard
                  key={node.n}
                  node={node}
                  focused={inStep && active === i}
                  done={p >= stepStart(i) + STEP}
                  dim={end}
                >
                  {i === 0 && <SignUpBody t={cardT} />}
                  {i === 1 && <ResumeBody t={cardT} />}
                  {i === 2 && <MatchBody t={cardT} />}
                  {i === 3 && <AlertsBody t={cardT} />}
                </NodeCard>
              );
            })}
          </div>

          {/* Caption */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-bg-subtle via-bg-subtle/90 to-transparent px-5 pb-5 pt-16 sm:bg-none md:inset-x-auto md:bottom-6 md:left-6 md:max-w-md md:p-0"
            style={{ opacity: captionOpacity }}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={active}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              >
                <p className="font-mono text-xs font-semibold text-accent-ink">
                  {NODES[active].n} / 0{NODES.length}
                </p>
                <h3 className="mt-1 text-2xl font-semibold tracking-tight md:text-4xl">{NODES[active].title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-fg-muted md:text-sm">{NODES[active].caption}</p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* End state */}
          <div
            className="absolute inset-0 grid place-items-center bg-bg-subtle/55 text-center backdrop-blur-[2px]"
            style={{ opacity: end, pointerEvents: end > 0.6 ? "auto" : "none" }}
          >
            <div style={{ transform: `translateY(${(1 - end) * 12}px)` }}>
              <p className="text-4xl font-bold tracking-tighter md:text-6xl">
                Your <span className="text-accent">turn.</span>
              </p>
              <Link
                href={signedIn ? "/dashboard" : "/signup"}
                className="mt-4 inline-flex h-10 items-center rounded-xl bg-accent px-5 text-sm font-semibold text-accent-fg shadow-[0_10px_30px_-10px_var(--accent)] transition-transform active:scale-[0.98]"
              >
                {signedIn ? "Open your feed" : "Create your feed"}
              </Link>
            </div>
          </div>

          {/* Minimap */}
          <div
            className="absolute bottom-4 right-4 hidden overflow-hidden rounded-xl border border-border bg-surface/90 backdrop-blur sm:block"
            style={{ width: MM_W + 2, height: MM_H + 2 }}
            aria-hidden="true"
          >
            {NODES.map((node, i) => (
              <i
                key={i}
                className={cn(
                  "absolute rounded-[3px] transition-colors duration-300",
                  inStep && active === i ? "bg-accent" : p >= stepStart(i) + STEP ? "bg-accent/45" : "bg-border-strong",
                )}
                style={{ left: node.x * mm, top: node.y * mm, width: NW * mm, height: NH * mm }}
              />
            ))}
            <i
              className="absolute rounded-[4px] border border-accent"
              style={{ left: view.x, top: view.y, width: Math.min(view.w, MM_W - view.x), height: Math.min(view.h, MM_H - view.y) }}
            />
          </div>

          {/* Progress bar */}
          <i className="absolute bottom-0 left-0 h-[2px] w-full origin-left bg-accent" style={{ transform: `scaleX(${p})` }} />
        </div>

        {/* Step tabs */}
        <div
          className="flex h-13 shrink-0 items-center justify-center gap-2 border-t border-border bg-surface px-4 py-2"
          role="tablist"
          aria-label="Walkthrough steps"
        >
          {NODES.map((node, i) => {
            const f = clamp((p - stepStart(i)) / STEP);
            const on = (inStep && active === i) || (p >= OUTRO && i === NODES.length - 1);
            return (
              <button
                key={node.n}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => goTo(i)}
                className={cn(
                  "relative flex min-w-0 items-center gap-1.5 overflow-hidden rounded-full border px-3.5 py-1.5 text-xs font-medium leading-tight transition-colors sm:text-sm",
                  on
                    ? "border-border-strong bg-surface text-fg shadow-xs"
                    : "border-border bg-surface/60 text-fg-muted hover:text-fg",
                )}
              >
                <b className={cn("font-mono text-[11px]", on ? "text-accent-ink" : "text-fg-subtle")}>{node.n}</b>
                <span className="truncate">{node.tab}</span>
                <i className="absolute inset-x-3 bottom-0 h-[2px] origin-left rounded-full bg-accent" style={{ transform: `scaleX(${f})` }} />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------
function Word({ i, children, className, reduced }: { i: number; children: React.ReactNode; className?: string; reduced: boolean }) {
  if (reduced) {
    return (
      <span className={cn("inline-block", className)}>
        {children}
        {"\u00A0"}
      </span>
    );
  }
  return (
    <motion.span
      className={cn("inline-block", className)}
      initial={{ opacity: 0, y: "0.4em", filter: "blur(6px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "-10% 0px" }}
      transition={{ type: "spring", stiffness: 100, damping: 20, delay: i * 0.06 }}
    >
      {children}
      {"\u00A0"}
    </motion.span>
  );
}

function Port({ x, y, on }: { x: number; y: number; on: boolean }) {
  return <circle cx={x} cy={y} r={5} fill="var(--surface)" stroke={on ? "var(--accent)" : "var(--border-strong)"} strokeWidth={1.5} />;
}

function Sticky({ x, y, r, text, dim }: { x: number; y: number; r: number; text: string; dim: number }) {
  return (
    <div
      className="absolute w-[178px] rounded-lg px-4 pb-3.5 pt-4 text-[13.5px] font-semibold leading-snug text-fg shadow-[0_10px_24px_-14px_oklch(0.2_0.02_160/0.5)]"
      style={{
        left: x,
        top: y,
        transform: `rotate(${r}deg)`,
        background: "color-mix(in oklab, var(--accent) 28%, var(--surface))",
        opacity: lerp(1, 0.45, dim),
      }}
    >
      <i className="absolute -top-2 left-1/2 h-3.5 w-12 -translate-x-1/2 rotate-[-3deg] rounded-[2px] bg-fg/10" aria-hidden="true" />
      {text}
    </div>
  );
}

function NodeCard({
  node, focused, done, dim, children,
}: { node: Node; focused: boolean; done: boolean; dim: number; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "absolute flex flex-col rounded-2xl border bg-surface transition-[border-color,box-shadow] duration-500",
        focused
          ? "border-accent shadow-[0_0_0_5px_var(--accent-soft),0_24px_60px_-24px_var(--accent)]"
          : "border-border shadow-[var(--shadow)]",
      )}
      style={{ left: node.x, top: node.y, width: NW, height: NH, opacity: lerp(1, 0.5, dim) }}
    >
      <div className="flex h-[52px] shrink-0 items-center gap-2 border-b border-border px-4">
        <i className={cn("size-2.5 rounded-full transition-colors", focused || done ? "bg-accent" : "bg-border-strong")} />
        <span className="font-mono text-xs font-semibold text-accent-ink">{node.n}</span>
        <span className="text-[15px] font-semibold tracking-tight">{node.title}</span>
        {done && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 18 }}
            className="ml-auto grid size-5 place-items-center rounded-full bg-accent text-accent-fg"
          >
            <Check size={11} weight="bold" />
          </motion.span>
        )}
      </div>
      <div className="min-h-0 flex-1 p-3">
        <div className="relative h-full rounded-xl border border-border bg-bg-subtle p-3.5">{children}</div>
      </div>
    </div>
  );
}

function YouCursor({ right, y, show, pressed = false }: { right: number; y: number; show: boolean; pressed?: boolean }) {
  return (
    <div
      className="pointer-events-none absolute z-10 flex items-start transition-opacity duration-200"
      style={{ right, top: y, opacity: show ? 1 : 0, transform: `scale(${pressed ? 0.9 : 1})` }}
      aria-hidden="true"
    >
      <svg width="14" height="16" viewBox="0 0 14 16" className="drop-shadow">
        <path d="M1 1l11 6.5-5 1.2L4.6 14z" fill="var(--fg)" stroke="var(--surface)" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
      <span className="mt-3 rounded-full bg-accent px-1.5 py-px text-[9px] font-bold text-accent-fg">You</span>
    </div>
  );
}

const pop = (v: number) => ({ opacity: v, transform: `translateY(${(1 - v) * 6}px) scale(${0.92 + v * 0.08})` });

function SignUpBody({ t }: { t: number }) {
  const email = "you@campus.edu";
  const typed = email.slice(0, Math.round(clamp(t / 0.4) * email.length));
  const move = ease(clamp((t - 0.38) / 0.22));
  const pressed = t > 0.6 && t < 0.68;
  const sent = clamp((t - 0.66) / 0.1);
  return (
    <>
      <div className="flex h-10 items-center rounded-lg border border-border bg-surface px-3 text-[13px]">
        {typed ? <span>{typed}</span> : <span className="text-fg-subtle">you@example.com</span>}
        {t > 0 && t < 0.45 && <span className="ml-px h-4 w-px animate-pulse bg-fg" />}
      </div>
      <div
        className="mt-2.5 flex h-10 items-center justify-center rounded-lg bg-accent text-[13px] font-semibold text-accent-fg transition-transform"
        style={{ transform: pressed ? "scale(0.97)" : undefined }}
      >
        Create account
      </div>
      <div className="mx-auto mt-2.5 flex w-fit items-center gap-1 rounded-full bg-accent-soft px-3 py-1 text-[11.5px] font-semibold text-accent-ink" style={pop(sent)}>
        <Check size={11} weight="bold" /> Account ready
      </div>
      <YouCursor right={lerp(24, 72, move)} y={lerp(122, 66, move)} show={t > 0.36 && t < 0.97} pressed={pressed} />
    </>
  );
}

function ResumeBody({ t }: { t: number }) {
  const up = clamp(t / 0.4);
  const skills = ["React", "Python", "SQL", "Figma", "Docker", "Next.js"];
  return (
    <>
      <div className="flex h-11 items-center gap-2.5 rounded-lg border border-border bg-surface px-3">
        <span className="grid size-7 place-items-center rounded-md bg-accent-soft text-accent-ink">
          <FileText size={14} weight="bold" />
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-[12.5px] font-medium">resume.pdf</span>
          <span className="block text-[10.5px] text-fg-subtle">{up < 1 ? "Uploading…" : "Read by Gemini"}</span>
        </span>
        <span className="font-mono text-[11px] tabular-nums text-fg-subtle">{Math.round(up * 100)}%</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border">
        <div className="h-full origin-left rounded-full bg-accent" style={{ transform: `scaleX(${up})` }} />
      </div>
      <p className="mt-3 flex items-center gap-1 text-[10.5px] font-medium uppercase tracking-wider text-fg-subtle" style={{ opacity: clamp((t - 0.4) / 0.08) }}>
        <Sparkle size={11} weight="fill" className="text-accent" /> Skills found
      </p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {skills.map((s, k) => (
          <span key={s} className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11.5px] font-medium" style={pop(clamp((t - 0.45 - k * 0.07) / 0.08))}>
            {s}
          </span>
        ))}
      </div>
    </>
  );
}

function MatchBody({ t }: { t: number }) {
  const rows = [
    { l: "F", title: "Frontend intern", sub: "Remote · closes in 9d", score: 92 },
    { l: "A", title: "AI hackathon", sub: "Lahore · this weekend", score: 87 },
    { l: "D", title: "DAAD scholarship", sub: "Germany · funded", score: 74 },
  ];
  const move = ease(clamp((t - 0.55) / 0.18));
  const saved = t > 0.76;
  return (
    <>
      <div className="flex flex-col gap-1.5">
        {rows.map((r, k) => {
          const v = clamp((t - k * 0.1) / 0.4);
          return (
            <div
              key={r.title}
              className={cn(
                "flex h-[42px] items-center gap-2.5 rounded-lg px-2.5 transition-colors duration-300",
                k === 0 && saved ? "bg-accent-soft ring-1 ring-accent" : "bg-surface",
              )}
              style={{ opacity: lerp(0.35, 1, clamp(v * 3)) }}
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-md border border-border bg-surface-2 text-[10.5px] font-bold text-fg-muted">{r.l}</span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-[12px] font-medium">{r.title}</span>
                <span className="block truncate text-[10px] text-fg-subtle">{r.sub}</span>
              </span>
              {k === 0 && saved && <span className="text-[10px] font-semibold text-accent-ink">Saved</span>}
              <span className="rounded-md bg-accent-soft px-2 py-0.5 font-mono text-[11.5px] font-semibold tabular-nums text-accent-ink">
                {Math.round(r.score * ease(v))}
              </span>
            </div>
          );
        })}
      </div>
      <YouCursor right={lerp(24, 76, move)} y={lerp(122, 20, move)} show={t > 0.52 && t < 0.97} pressed={t > 0.72 && t < 0.78} />
    </>
  );
}

function AlertsBody({ t }: { t: number }) {
  const n = Math.round(24 * ease(clamp(t / 0.5)));
  const draw = clamp(t / 0.55);
  const chip = clamp((t - 0.6) / 0.1);
  const line = "M0 50 C 26 48, 40 36, 66 38 S 106 24, 134 27 S 184 12, 212 14 S 252 5, 280 4";
  return (
    <>
      <div className="flex items-start justify-between">
        <div className="flex items-baseline gap-1.5">
          <span className="text-3xl font-semibold tabular-nums tracking-tight">{n}</span>
          <span className="text-[11px] text-fg-subtle">new matches</span>
        </div>
        <span className="relative grid size-8 place-items-center rounded-lg border border-border bg-surface text-fg-muted">
          <BellRinging size={15} weight={n > 0 ? "fill" : "regular"} className={n > 0 ? "text-accent" : undefined} />
          {n > 0 && <i className="absolute -right-1 -top-1 size-2.5 rounded-full border-2 border-surface bg-accent" />}
        </span>
      </div>
      <svg viewBox="0 0 280 56" className="mt-1.5 h-14 w-full overflow-visible" preserveAspectRatio="none" aria-hidden="true">
        <line x1="0" y1="54" x2="280" y2="54" stroke="var(--border)" strokeWidth="1" strokeDasharray="3 3" />
        <path d={`${line} L 280 54 L 0 54 Z`} fill="var(--accent-soft)" opacity={draw * 0.85} />
        <path d={line} fill="none" stroke="var(--accent)" strokeWidth={2.4} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - draw} />
        {draw > 0.9 && <circle cx="280" cy="4" r="3.5" fill="var(--accent)" />}
      </svg>
      <div className="mt-2 flex w-fit items-center gap-1 rounded-full bg-accent-soft px-3 py-1 text-[11px] font-semibold text-accent-ink" style={pop(chip)}>
        <MapPin size={12} weight="fill" /> Hackathon near you
      </div>
    </>
  );
}
