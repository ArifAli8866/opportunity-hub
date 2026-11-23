"use client";

// Hero: a deep, always-dark stage with a perspective line grid fanning in from the top,
// drifting/twinkling star dust on a canvas, a silver gradient headline, a glass pill CTA
// with a lit bottom edge, and a product preview rising out of a glowing horizon.
// On desktop the preview renders a rich multi-column feed table; on phones it renders
// purpose-built stacked opportunity cards so metadata stays clear and scannable.

import { Bell, BookmarkSimple, House, MagnifyingGlass, MapPin, Sliders, SortAscending, Sparkle } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { CategoryIcon } from "@/components/category-icon";
import type { PreviewItem } from "@/components/landing/feed-preview";
import { LogoMark } from "@/components/logo";
import { CATEGORY_META } from "@/lib/categories";
import type { Category } from "@/lib/types";

const STAGE_BG = "oklch(0.135 0.022 172)";
const LINE = "oklch(0.78 0.08 165 / 0.16)";
const FLOOR_LINE = "oklch(0.85 0.12 162 / 0.28)";

// ---------------------------------------------------------------------------
// Star dust: slow upward drift with a twinkle. Pauses off-screen; with reduced
// motion it draws once and stays still (and responds to live preference changes).
// ---------------------------------------------------------------------------
function StarDust() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = mq.matches;
    let w = 0;
    let h = 0;
    let raf = 0;
    let visible = true;
    type Star = { x: number; y: number; r: number; vy: number; vx: number; phase: number; speed: number };
    let stars: Star[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round((w * h) / 9000);
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() < 0.15 ? 1.3 : 0.7 + Math.random() * 0.5,
        vy: -(0.03 + Math.random() * 0.12),
        vx: (Math.random() - 0.5) * 0.05,
        phase: Math.random() * Math.PI * 2,
        speed: 0.6 + Math.random() * 1.6,
      }));
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        if (!reduced) {
          s.y += s.vy;
          s.x += s.vx;
          if (s.y < -4) {
            s.y = h + 4;
            s.x = Math.random() * w;
          }
        }
        const a = reduced ? 0.55 : 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(t * 0.001 * s.speed + s.phase));
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(220, 255, 238, ${a.toFixed(3)})`;
        ctx.fill();
      }
    };

    const loop = (t: number) => {
      raf = 0;
      if (!visible || reduced) return;
      draw(t);
      raf = requestAnimationFrame(loop);
    };

    const onMotionChange = (e: MediaQueryListEvent) => {
      reduced = e.matches;
      if (reduced) {
        cancelAnimationFrame(raf);
        raf = 0;
        draw(0);
      } else if (visible && !raf) {
        raf = requestAnimationFrame(loop);
      }
    };
    mq.addEventListener("change", onMotionChange);

    resize();
    draw(0);
    if (!reduced) raf = requestAnimationFrame(loop);
    const ro = new ResizeObserver(() => {
      resize();
      draw(performance.now());
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf && !reduced) raf = requestAnimationFrame(loop);
    });
    io.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      mq.removeEventListener("change", onMotionChange);
      ro.disconnect();
      io.disconnect();
    };
  }, []);
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />;
}

// ---------------------------------------------------------------------------
// Line art
// ---------------------------------------------------------------------------
function TopGrid() {
  const W = 1248;
  const cx = W / 2;
  const xs = Array.from({ length: 15 }, (_, i) => i * (W / 14));
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${W} 420`}
      preserveAspectRatio="xMidYMin slice"
      className="pointer-events-none absolute left-1/2 top-[56px] h-[340px] w-[min(1248px,100%)] -translate-x-1/2 [mask-image:linear-gradient(to_bottom,black_35%,transparent_95%)] md:h-[420px]"
    >
      <g fill="none" stroke={LINE} strokeWidth="1">
        <path d={`M0 0 V22 Q0 52 30 52 H${W - 30} Q${W} 52 ${W} 22 V0`} />
        <path d={`M0 112 H${W}`} />
        <path d={`M0 176 H${W}`} />
        {xs.map((x, i) => {
          const tx = cx + (x - cx) * 0.12;
          const bend = 52 + Math.abs(x - cx) * 0.02;
          return <path key={i} d={`M${x} 52 V${bend} Q${x} ${bend + 40} ${x + (tx - x) * 0.18} ${bend + 70} L${tx} 420`} />;
        })}
      </g>
    </svg>
  );
}

function Floor() {
  const W = 1440;
  const cx = W / 2;
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${W} 360`}
      preserveAspectRatio="xMidYMin slice"
      className="pointer-events-none absolute inset-x-0 top-0 h-[280px] w-full [mask-image:radial-gradient(70%_100%_at_50%_100%,black_40%,transparent_85%)] md:h-[360px]"
    >
      <g fill="none" stroke={FLOOR_LINE} strokeWidth="1">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => {
          const half = 640 - i * 78;
          const top = 120 + i * 18;
          const r = 34;
          return (
            <path
              key={i}
              d={`M${cx - half} 360 V${top + r} Q${cx - half} ${top} ${cx - half + r} ${top} H${cx + half - r} Q${cx + half} ${top} ${cx + half} ${top + r} V360`}
            />
          );
        })}
        {Array.from({ length: 9 }, (_, i) => (
          <path key={`v${i}`} d={`M${cx + (i - 4) * 64} 200 L${cx + (i - 4) * 150} 360`} />
        ))}
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Product preview
// ---------------------------------------------------------------------------
type Row = { id: string; title: string; org: string; cat: Category; where: string; score: number };

const SAMPLE: Omit<Row, "score">[] = [
  { id: "a", title: "ML Research Intern, Speech", org: "Halden Labs", cat: "internships", where: "Remote" },
  { id: "b", title: "DevFest Lahore 2026", org: "GDG Lahore", cat: "events", where: "FAST NUCES, Lahore" },
  { id: "c", title: "Climate Data Hackathon", org: "Devpost", cat: "hackathons", where: "Online" },
  { id: "d", title: "DAAD Master's Scholarship", org: "DAAD", cat: "scholarships", where: "Germany" },
  { id: "e", title: "Mitacs Globalink Research", org: "Mitacs", cat: "research", where: "Canada" },
  { id: "f", title: "Codeforces Round (Div. 2)", org: "Codeforces", cat: "competitions", where: "Online" },
];

const EXAMPLE_SCORES = [94, 91, 88, 85, 82, 79, 76, 73, 71, 68];

function Spark({ score }: { score: number }) {
  const lit = Math.round((score / 100) * 12);
  return (
    <span className="flex h-4 items-end gap-[2px]" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <span
          key={i}
          className="w-[3px] rounded-[1px]"
          style={{ height: `${30 + ((i * 37) % 70)}%`, background: i === lit - 1 ? "oklch(0.78 0.15 162)" : "oklch(1 0 0 / 0.14)" }}
        />
      ))}
    </span>
  );
}

function scoreTone(n: number) {
  if (n >= 85) return "bg-[oklch(0.72_0.15_162/0.18)] text-[oklch(0.85_0.13_162)]";
  if (n >= 75) return "bg-[oklch(0.8_0.13_120/0.16)] text-[oklch(0.88_0.12_120)]";
  return "bg-[oklch(0.8_0.12_75/0.16)] text-[oklch(0.86_0.11_75)]";
}

function AppPreview({ items, total, live }: { items: Row[]; total: number | null; live: boolean }) {
  const metaNote = live
    ? total
      ? `${total.toLocaleString()} open · example match scores`
      : "Example match scores"
    : "Example listings & scores";

  return (
    <div
      className="relative mx-auto w-full max-w-[1200px] overflow-hidden rounded-t-[18px] border border-b-0 border-white/[0.09] text-white/85 shadow-[0_-30px_80px_-20px_oklch(0.7_0.17_162/0.35)] [mask-image:linear-gradient(to_bottom,black_78%,transparent_100%)] md:[mask-image:linear-gradient(to_bottom,black_55%,transparent_100%)]"
      style={{ background: "oklch(0.17 0.02 172 / 0.88)" }}
    >
      <span aria-hidden="true" className="absolute inset-x-[18%] top-0 h-px bg-gradient-to-r from-transparent via-[oklch(0.85_0.13_162)] to-transparent" />
      <div className="grid grid-cols-1 md:grid-cols-[200px_1fr]">
        <aside className="hidden border-r border-white/[0.07] p-3 text-[12.5px] md:block" aria-hidden="true">
          <div className="flex items-center gap-2 px-2 py-1.5 text-white/70">
            <LogoMark className="size-5 rounded-md" /> wayfind
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-lg px-2 py-1.5 text-white/60">
            <MagnifyingGlass size={14} /> Quick search
          </div>
          <p className="mb-1 mt-4 px-2 text-[10px] font-medium uppercase tracking-wider text-white/35">Main</p>
          {[
            { icon: <House size={14} />, label: "For you", on: true },
            { icon: <BookmarkSimple size={14} />, label: "Saved" },
            { icon: <Bell size={14} />, label: "Notifications" },
          ].map((i) => (
            <div key={i.label} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${i.on ? "bg-white/[0.07] text-white ring-1 ring-white/[0.06]" : "text-white/55"}`}>
              {i.icon} {i.label}
            </div>
          ))}
          <p className="mb-1 mt-4 px-2 text-[10px] font-medium uppercase tracking-wider text-white/35">Explore</p>
          {(["internships", "hackathons", "scholarships", "events"] as Category[]).map((c) => (
            <div key={c} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-white/55">
              <CategoryIcon category={c} className="size-3.5" /> {CATEGORY_META[c].label}
            </div>
          ))}
        </aside>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-white/[0.07] px-4 py-3 text-[13px]">
            <span className="font-semibold text-white">For you</span>
            <span className="text-white/35" aria-hidden="true">·</span>
            <span className="flex min-w-0 items-center gap-1 text-white/65">
              <Sparkle size={13} weight="fill" className="shrink-0 text-[oklch(0.8_0.15_162)]" />
              <span className="truncate">Ranked against your resume</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-white/[0.07] px-4 py-2 text-[11.5px] text-white/55 sm:py-2.5 sm:text-[12px]">
            <span className="hidden items-center gap-1.5 sm:flex"><Sliders size={13} /> Filter</span>
            <span className="hidden items-center gap-1.5 sm:flex"><SortAscending size={13} /> Best match</span>
            <span className="text-[11px] text-white/50 sm:ml-auto">{metaNote}</span>
          </div>

          {/* Mobile-native card preview: readable title, category, organizer, location, and score */}
          <ul className="grid divide-y divide-white/[0.06] md:hidden" aria-label="Sample matched opportunities">
            {items.slice(0, 4).map((r) => (
              <li key={r.id} className="flex items-start gap-3 px-4 py-3 text-left">
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-white/[0.07] text-[oklch(0.85_0.13_162)]">
                  <CategoryIcon category={r.cat} className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 text-[13px] font-medium text-white/95">{r.title}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] text-white/55">
                    {r.org && <span className="truncate">{r.org}</span>}
                    {r.org && <span aria-hidden="true">·</span>}
                    <span className="inline-flex items-center gap-1 truncate">
                      <MapPin size={10} className="shrink-0" />
                      {r.where}
                    </span>
                  </p>
                  <span className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[10.5px] text-white/65">
                    {CATEGORY_META[r.cat].singular}
                  </span>
                </div>
                <span className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${scoreTone(r.score)}`}>
                  {r.score}%
                </span>
              </li>
            ))}
          </ul>

          {/* Desktop/tablet table preview */}
          <div className="relative hidden md:block">
            <table className="w-full table-fixed text-left text-[12.5px]">
              <thead className="text-[11px] text-white/40">
                <tr className="border-b border-white/[0.06]">
                  <th className="w-[34%] px-4 py-2.5 font-medium">Opportunity</th>
                  <th className="hidden px-2 py-2.5 font-medium lg:table-cell">Category</th>
                  <th className="px-2 py-2.5 font-medium">Organizer</th>
                  <th className="px-2 py-2.5 font-medium">Location</th>
                  <th className="hidden px-2 py-2.5 font-medium xl:table-cell">Fit</th>
                  <th className="w-[68px] px-2 py-2.5 font-medium">Match</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.id} className="border-b border-white/[0.05]">
                    <td className="truncate px-4 py-2.5 text-white/85">{r.title}</td>
                    <td className="hidden px-2 py-2.5 lg:table-cell">
                      <span className="inline-flex max-w-full items-center gap-1 truncate rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[11px] text-white/60">
                        <CategoryIcon category={r.cat} className="size-3 shrink-0" /> {CATEGORY_META[r.cat].singular}
                      </span>
                    </td>
                    <td className="truncate px-2 py-2.5 text-white/60">{r.org}</td>
                    <td className="truncate px-2 py-2.5 text-white/60">{r.where}</td>
                    <td className="hidden px-2 py-2.5 xl:table-cell"><Spark score={r.score} /></td>
                    <td className="px-2 py-2.5">
                      <span className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${scoreTone(r.score)}`}>{r.score}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Hero
// ---------------------------------------------------------------------------
export function Hero({ signedIn, total, preview }: { signedIn: boolean; total: number | null; preview: PreviewItem[] | null }) {
  const live = !!preview?.length;
  const rows: Row[] = (live ? preview! : SAMPLE).slice(0, 10).map((p, i) => ({
    id: p.id,
    title: p.title,
    org: p.org,
    cat: p.cat,
    where: p.where,
    score: EXAMPLE_SCORES[i] ?? 65,
  }));

  return (
    <section className="relative isolate overflow-hidden text-white" style={{ background: STAGE_BG }}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(120% 60% at 50% 0%, oklch(0.22 0.04 170 / 0.9), transparent 60%), radial-gradient(90% 70% at 50% 100%, oklch(0.2 0.05 165 / 0.6), transparent 70%)",
        }}
      />
      <StarDust />
      <TopGrid />

      {/* Copy */}
      <div className="relative mx-auto max-w-[1200px] px-4 pt-[92px] text-center sm:pt-[120px] md:pt-[180px]">
        <h1
          className="bg-clip-text pb-2 text-[2.25rem] font-bold leading-[1.08] tracking-[-0.02em] text-transparent sm:text-5xl md:text-[60px] md:leading-[72px] lg:text-[68px] lg:leading-[80px]"
          style={{ backgroundImage: "linear-gradient(rgb(255,255,255) 22.5%, rgba(255,255,255,0.7) 100%)" }}
        >
          Find it once. Never miss it again.
        </h1>
        <p className="mx-auto mt-3.5 max-w-[46rem] text-[15.5px] leading-relaxed text-white/65 sm:mt-4 sm:text-[17px] md:text-xl md:leading-[1.45]">
          Upload your resume once. Wayfind ranks internships, research, hackathons, scholarships, courses, contests and events by
          how well they fit you, and tells you when a new one shows up.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3 sm:mt-8 md:mt-10">
          <Link
            href={signedIn ? "/dashboard" : "/signup"}
            className="relative inline-flex h-11 items-center rounded-full border border-white/15 px-6 text-[15px] font-medium text-white/95 transition-colors hover:border-white/25 hover:text-white"
            style={{
              backgroundColor: "rgba(255,255,255,0.06)",
              backgroundImage: "radial-gradient(107.5% 107.5% at 50% 215%, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0) 100%)",
            }}
          >
            {signedIn ? "Open your dashboard" : "Create your free feed"}
            <span aria-hidden="true" className="absolute inset-x-6 -bottom-px h-px bg-gradient-to-r from-transparent via-[oklch(0.85_0.13_162)] to-transparent" />
          </Link>
        </div>
      </div>

      {/* Horizon + preview: tighter on mobile so the product preview sits right under the CTA */}
      <div className="relative mt-8 sm:mt-12 md:mt-[72px]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-[28px] h-[240px] md:-top-[40px] md:h-[360px]">
          <Floor />
          <div
            className="absolute left-1/2 top-[30px] h-[220px] w-[min(1180px,96vw)] -translate-x-1/2 rounded-[50%] blur-[52px] md:top-[70px] md:h-[300px] md:blur-[56px]"
            style={{ background: "radial-gradient(closest-side, oklch(0.8 0.19 160 / 0.9), oklch(0.62 0.2 162 / 0.55) 55%, transparent 100%)" }}
          />
          <div
            className="absolute left-1/2 top-[80px] h-[90px] w-[min(820px,80vw)] -translate-x-1/2 rounded-[50%] blur-[26px] md:top-[160px] md:h-[110px] md:blur-[30px]"
            style={{ background: "radial-gradient(closest-side, oklch(0.96 0.1 160 / 0.9), oklch(0.85 0.15 160 / 0.5) 60%, transparent 100%)" }}
          />
          <div
            className="absolute left-1/2 top-[130px] h-[48px] w-[min(1100px,90vw)] -translate-x-1/2 blur-[16px] md:top-[230px] md:h-[60px] md:blur-[18px]"
            style={{ background: "linear-gradient(to bottom, transparent, oklch(0.9 0.14 160 / 0.5), transparent)" }}
          />
        </div>
        <div className="relative px-3 pt-[44px] sm:px-4 sm:pt-[96px] md:px-8 md:pt-[160px]">
          <AppPreview items={rows} total={total} live={live} />
        </div>
        {/* stage -> page */}
        <div aria-hidden="true" className="pointer-events-none h-16 sm:h-28 md:h-48" style={{ background: `linear-gradient(to bottom, ${STAGE_BG}, var(--bg))` }} />
      </div>
    </section>
  );
}
