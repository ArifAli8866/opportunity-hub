"use client";

// Hero: a deep, always-dark stage with a perspective line grid fanning in from the top,
// drifting/twinkling star dust on a canvas, a silver gradient headline, a glass pill CTA
// with a lit bottom edge, and a product preview rising out of a glowing horizon.
// On desktop the preview renders a rich multi-column feed table; on phones it renders
// purpose-built stacked opportunity cards so metadata stays clear and scannable.

import { Bell, BookmarkSimple, Compass, House, MagnifyingGlass, MapPin, Sliders, SortAscending } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { GitHubBrandIcon, GoogleBrandIcon } from "@/components/auth/oauth-buttons";
import { CategoryIcon } from "@/components/category-icon";
import type { PreviewItem } from "@/components/landing/feed-preview";
import { LogoMark } from "@/components/logo";
import { friendlyAuthError } from "@/lib/auth-errors";
import { CATEGORY_META } from "@/lib/categories";
import { createClient } from "@/lib/supabase/client";
import type { Category } from "@/lib/types";

const STAGE_BG = "oklch(0.155 0.018 248)";
const LINE = "oklch(0.84 0.022 232 / 0.13)";
const FLOOR_LINE = "oklch(0.84 0.055 192 / 0.24)";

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
        ctx.fillStyle = `rgba(232, 244, 255, ${a.toFixed(3)})`;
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
  const W = 1600;
  const cx = W / 2;
  const xs = Array.from({ length: 17 }, (_, i) => i * (W / 16));
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${W} 360`}
      preserveAspectRatio="xMidYMin slice"
      className="pointer-events-none absolute left-1/2 top-0 h-[260px] w-full -translate-x-1/2 [mask-image:linear-gradient(to_bottom,black_35%,transparent_95%)] md:h-[320px]"
    >
      <g fill="none" stroke={LINE} strokeWidth="1">
        <path d={`M0 0 V22 Q0 52 30 52 H${W - 30} Q${W} 52 ${W} 22 V0`} />
        <path d={`M0 108 H${W}`} />
        <path d={`M0 164 H${W}`} />
        {xs.map((x, i) => {
          const tx = cx + (x - cx) * 0.12;
          const bend = 52 + Math.abs(x - cx) * 0.02;
          return <path key={i} d={`M${x} 52 V${bend} Q${x} ${bend + 36} ${x + (tx - x) * 0.18} ${bend + 62} L${tx} 360`} />;
        })}
      </g>
    </svg>
  );
}

function Floor() {
  const W = 1680;
  const cx = W / 2;
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${W} 260`}
      preserveAspectRatio="xMidYMin slice"
      className="pointer-events-none absolute inset-x-0 top-0 h-[180px] w-full [mask-image:radial-gradient(75%_100%_at_50%_100%,black_40%,transparent_85%)] md:h-[230px]"
    >
      <g fill="none" stroke={FLOOR_LINE} strokeWidth="1">
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const half = 760 - i * 92;
          const top = 74 + i * 16;
          const r = 30;
          return (
            <path
              key={i}
              d={`M${cx - half} 260 V${top + r} Q${cx - half} ${top} ${cx - half + r} ${top} H${cx + half - r} Q${cx + half} ${top} ${cx + half} ${top + r} V260`}
            />
          );
        })}
        {Array.from({ length: 11 }, (_, i) => (
          <path key={`v${i}`} d={`M${cx + (i - 5) * 68} 140 L${cx + (i - 5) * 165} 260`} />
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
          style={{ height: `${30 + ((i * 37) % 70)}%`, background: i === lit - 1 ? "oklch(0.8 0.11 182)" : "oklch(1 0 0 / 0.14)" }}
        />
      ))}
    </span>
  );
}

function scoreTone(n: number) {
  if (n >= 85) return "bg-[oklch(0.74_0.11_180/0.2)] text-[oklch(0.87_0.1_180)]";
  if (n >= 75) return "bg-[oklch(0.78_0.09_215/0.2)] text-[oklch(0.88_0.08_215)]";
  return "bg-[oklch(0.8_0.1_75/0.16)] text-[oklch(0.88_0.09_75)]";
}

function AppPreview({ items, total, live }: { items: Row[]; total: number | null; live: boolean }) {
  const metaNote = live
    ? total
      ? `${total.toLocaleString()} open · example match scores`
      : "Example match scores"
    : "Example listings & scores";

  return (
    <div
      className="relative mx-auto w-full max-w-[1600px] overflow-hidden rounded-t-[18px] border border-b-0 border-white/[0.11] text-white/85 shadow-[0_-24px_70px_-20px_oklch(0.66_0.12_205/0.35)] [mask-image:linear-gradient(to_bottom,black_82%,transparent_100%)] md:[mask-image:linear-gradient(to_bottom,black_70%,transparent_100%)]"
      style={{ background: "oklch(0.19 0.017 248 / 0.9)" }}
    >
      <span aria-hidden="true" className="absolute inset-x-[16%] top-0 h-px bg-gradient-to-r from-transparent via-[oklch(0.86_0.08_192)] to-transparent" />
      <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] xl:grid-cols-[224px_1fr]">
        <aside className="hidden border-r border-white/[0.07] p-2.5 text-[12px] md:block" aria-hidden="true">
          <div className="flex items-center gap-2 px-2 py-1 text-white/70">
            <LogoMark className="size-5 rounded-md" /> wayfind
          </div>
          <div className="mt-2 flex items-center gap-2 rounded-lg px-2 py-1 text-white/60">
            <MagnifyingGlass size={13} /> Quick search
          </div>
          <p className="mb-0.5 mt-2.5 px-2 text-[10px] font-medium uppercase tracking-wider text-white/35">Main</p>
          {[
            { icon: <House size={13} />, label: "For you", on: true },
            { icon: <BookmarkSimple size={13} />, label: "Saved" },
            { icon: <Bell size={13} />, label: "Notifications" },
          ].map((i) => (
            <div key={i.label} className={`flex items-center gap-2 rounded-lg px-2 py-1 ${i.on ? "bg-white/[0.07] text-white ring-1 ring-white/[0.06]" : "text-white/55"}`}>
              {i.icon} {i.label}
            </div>
          ))}
          <p className="mb-0.5 mt-2.5 px-2 text-[10px] font-medium uppercase tracking-wider text-white/35">Explore</p>
          {(["internships", "hackathons", "scholarships"] as Category[]).map((c) => (
            <div key={c} className="flex items-center gap-2 rounded-lg px-2 py-1 text-white/55">
              <CategoryIcon category={c} className="size-3.5" /> {CATEGORY_META[c].label}
            </div>
          ))}
        </aside>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-white/[0.07] px-4 py-2.5 text-[12.5px]">
            <span className="font-semibold text-white">For you</span>
            <span className="text-white/35" aria-hidden="true">·</span>
            <span className="flex min-w-0 items-center gap-1 text-white/65">
              <Compass size={13} weight="duotone" className="shrink-0 text-[oklch(0.82_0.1_185)]" />
              <span className="truncate">Ranked against your resume</span>
            </span>
            <span className="ml-auto hidden items-center gap-3 text-[11px] text-white/50 sm:flex">
              <span className="inline-flex items-center gap-1"><Sliders size={12} /> Filter</span>
              <span className="inline-flex items-center gap-1"><SortAscending size={12} /> Best match</span>
              <span>{metaNote}</span>
            </span>
          </div>

          {/* Mobile-native card preview: readable title, category, organizer, location, and score */}
          <ul className="grid divide-y divide-white/[0.06] md:hidden" aria-label="Sample matched opportunities">
            {items.slice(0, 3).map((r) => (
              <li key={r.id} className="flex items-start gap-3 px-4 py-2.5 text-left">
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-white/[0.08] text-[oklch(0.86_0.09_188)]">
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
                  <th className="w-[34%] px-4 py-2 font-medium">Opportunity</th>
                  <th className="hidden px-2 py-2 font-medium lg:table-cell">Category</th>
                  <th className="px-2 py-2 font-medium">Organizer</th>
                  <th className="px-2 py-2 font-medium">Location</th>
                  <th className="hidden px-2 py-2 font-medium xl:table-cell">Fit</th>
                  <th className="w-[68px] px-2 py-2 font-medium">Match</th>
                </tr>
              </thead>
              <tbody>
                {items.slice(0, 4).map((r) => (
                  <tr key={r.id} className="border-b border-white/[0.05]">
                    <td className="truncate px-4 py-2 text-white/85">{r.title}</td>
                    <td className="hidden px-2 py-2 lg:table-cell">
                      <span className="inline-flex max-w-full items-center gap-1 truncate rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[11px] text-white/60">
                        <CategoryIcon category={r.cat} className="size-3 shrink-0" /> {CATEGORY_META[r.cat].singular}
                      </span>
                    </td>
                    <td className="truncate px-2 py-2 text-white/60">{r.org}</td>
                    <td className="truncate px-2 py-2 text-white/60">{r.where}</td>
                    <td className="hidden px-2 py-2 xl:table-cell"><Spark score={r.score} /></td>
                    <td className="px-2 py-2">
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
export function Hero({ total, preview }: { total: number | null; preview: PreviewItem[] | null }) {
  const [oauthLoading, setOauthLoading] = useState<"google" | "github" | null>(null);

  const live = !!preview?.length;
  const rows: Row[] = (live ? preview! : SAMPLE).slice(0, 6).map((p, i) => ({
    id: p.id,
    title: p.title,
    org: p.org,
    cat: p.cat,
    where: p.where,
    score: EXAMPLE_SCORES[i] ?? 65,
  }));

  const continueWith = async (provider: "google" | "github") => {
    setOauthLoading(provider);
    let redirected = false;
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: `${window.location.origin}/auth/callback?next=/dashboard` },
      });
      if (error) {
        toast.error(friendlyAuthError(error, "oauth"));
        return;
      }
      if (data?.url) redirected = true;
    } catch (err) {
      toast.error(friendlyAuthError(err, "oauth"));
    } finally {
      if (!redirected) setOauthLoading(null);
    }
  };

  return (
    <section className="relative isolate overflow-hidden text-white" style={{ background: STAGE_BG }}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(115% 58% at 50% 0%, oklch(0.28 0.042 232 / 0.82), transparent 62%), radial-gradient(85% 68% at 50% 100%, oklch(0.25 0.055 186 / 0.52), transparent 72%)",
        }}
      />
      <StarDust />
      <TopGrid />

      {/* Copy */}
      <div className="relative mx-auto max-w-[1440px] px-4 pt-[28px] text-center sm:px-6 sm:pt-[34px] md:pt-[42px] lg:px-10">
        <h1
          className="bg-clip-text pb-1.5 text-[1.9rem] font-bold leading-[1.08] tracking-[-0.025em] text-transparent sm:text-[2.75rem] md:text-[50px] lg:text-[58px]"
          style={{ backgroundImage: "linear-gradient(rgb(255,255,255) 28%, rgba(226,238,250,0.82) 100%)" }}
        >
          Find it once. Never miss it again.
        </h1>
        <p className="mx-auto mt-2.5 max-w-[44rem] text-[14px] leading-relaxed text-white/70 sm:mt-3 sm:text-[16px] md:text-[17.5px] md:leading-[1.45]">
          Upload your resume once. Wayfind ranks internships, research, hackathons, scholarships, courses, contests and events by
          how well they fit you, and tells you when a new one shows up.
        </p>

        {/* Continue with Google & Continue with GitHub */}
        <div className="mx-auto mt-5 flex w-full max-w-[300px] flex-col items-stretch justify-center gap-2.5 sm:mt-6 sm:max-w-none sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
          <button
            type="button"
            disabled={oauthLoading !== null}
            onClick={() => continueWith("google")}
            className="inline-flex h-10 w-full items-center justify-center gap-2.5 rounded-full bg-white px-5 text-[13.5px] font-semibold text-[#181717] shadow-[0_10px_28px_-12px_rgba(255,255,255,0.45)] ring-1 ring-white/20 transition-[background-color,transform] hover:bg-white/92 active:scale-[0.98] disabled:opacity-60 sm:h-11 sm:w-auto sm:px-6 sm:text-[14.5px]"
          >
            {oauthLoading === "google" ? (
              <span className="size-4 animate-spin rounded-full border-2 border-[#181717] border-r-transparent" aria-hidden="true" />
            ) : (
              <GoogleBrandIcon className="size-[18px] shrink-0" />
            )}
            <span>Continue with Google</span>
          </button>
          <button
            type="button"
            disabled={oauthLoading !== null}
            onClick={() => continueWith("github")}
            className="inline-flex h-10 w-full items-center justify-center gap-2.5 rounded-full bg-white px-5 text-[13.5px] font-semibold text-[#181717] shadow-[0_10px_28px_-12px_rgba(255,255,255,0.45)] ring-1 ring-white/20 transition-[background-color,transform] hover:bg-white/92 active:scale-[0.98] disabled:opacity-60 sm:h-11 sm:w-auto sm:px-6 sm:text-[14.5px]"
          >
            {oauthLoading === "github" ? (
              <span className="size-4 animate-spin rounded-full border-2 border-[#181717] border-r-transparent" aria-hidden="true" />
            ) : (
              <GitHubBrandIcon className="size-[18px] shrink-0 text-[#181717]" />
            )}
            <span>Continue with GitHub</span>
          </button>
        </div>
      </div>

      {/* Compact horizon + preview so the white page section below stays visible on the initial viewport */}
      <div className="relative mt-4 sm:mt-5 md:mt-6">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-[18px] h-[170px] md:-top-[24px] md:h-[220px]">
          <Floor />
          <div
            className="absolute left-1/2 top-[16px] h-[160px] w-[min(1400px,96vw)] -translate-x-1/2 rounded-[50%] blur-[48px] md:top-[28px] md:h-[200px] md:blur-[54px]"
            style={{ background: "radial-gradient(closest-side, oklch(0.7 0.11 188 / 0.62), oklch(0.56 0.11 225 / 0.36) 56%, transparent 100%)" }}
          />
          <div
            className="absolute left-1/2 top-[54px] h-[68px] w-[min(920px,80vw)] -translate-x-1/2 rounded-[50%] blur-[26px] md:top-[82px] md:h-[84px] md:blur-[30px]"
            style={{ background: "radial-gradient(closest-side, oklch(0.96 0.025 198 / 0.78), oklch(0.78 0.08 184 / 0.36) 60%, transparent 100%)" }}
          />
        </div>
        <div className="relative px-3 pt-[20px] sm:px-6 sm:pt-[32px] md:pt-[42px] lg:px-10 xl:px-14">
          <AppPreview items={rows} total={total} live={live} />
        </div>
        {/* Smooth stage -> white page transition */}
        <div aria-hidden="true" className="pointer-events-none h-10 sm:h-12 md:h-14" style={{ background: `linear-gradient(to bottom, ${STAGE_BG}, var(--bg))` }} />
      </div>
    </section>
  );
}
