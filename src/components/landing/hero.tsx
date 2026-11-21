"use client";

// Hero: a full-bleed sky that runs from deep emerald behind the nav down to a pale
// horizon, a centred headline and calls to action, then rolling hills with the live
// feed preview rising out of them as you scroll, all fading into the page.

import { ArrowRight, Sparkle } from "@phosphor-icons/react";
import { motion, useScroll, useTransform } from "motion/react";
import Link from "next/link";
import { useRef } from "react";
import { FeedPreview, type PreviewItem } from "@/components/landing/feed-preview";

const SKY =
  "linear-gradient(to bottom, oklch(0.3 0.07 168) 0%, oklch(0.42 0.11 165) 14%, oklch(0.55 0.13 162) 32%, oklch(0.72 0.12 160) 50%, oklch(0.86 0.08 160) 68%, oklch(0.94 0.04 158) 84%, oklch(0.95 0.03 150) 100%)";

function rise(delay: number) {
  return {
    initial: { opacity: 0, y: 22, filter: "blur(10px)" },
    animate: { opacity: 1, y: 0, filter: "blur(0px)" },
    transition: { type: "spring" as const, stiffness: 80, damping: 18, delay },
  };
}

export function Hero({ signedIn, total, preview }: { signedIn: boolean; total: number | null; preview: PreviewItem[] | null }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const mockY = useTransform(scrollYProgress, [0, 1], [90, -60]);
  const mockScale = useTransform(scrollYProgress, [0, 0.6], [0.94, 1]);
  const hillsBackY = useTransform(scrollYProgress, [0, 1], [0, -40]);
  const hillsFrontY = useTransform(scrollYProgress, [0, 1], [0, -90]);
  const copyY = useTransform(scrollYProgress, [0, 0.5], [0, -40]);
  const copyOpacity = useTransform(scrollYProgress, [0, 0.45], [1, 0]);

  return (
    <section ref={ref} className="relative isolate overflow-hidden">
      {/* Sky */}
      <div aria-hidden="true" className="absolute inset-0 -z-20" style={{ background: SKY }} />
      {/* Soft side vignette, like light falling off at the edges */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 [background:radial-gradient(120%_70%_at_50%_0%,transparent_55%,oklch(0.25_0.06_168/0.16))]"
      />

      {/* Copy */}
      <motion.div style={{ y: copyY, opacity: copyOpacity }} className="mx-auto max-w-3xl px-4 pt-[156px] text-center text-white md:pt-[180px]">
        <motion.span
          {...rise(0)}
          className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-1 text-xs font-medium text-white/90 ring-1 ring-white/20 backdrop-blur"
        >
          <Sparkle size={12} weight="fill" />
          {total ? `${total.toLocaleString()} open opportunities right now` : "Opportunities matched to your resume"}
        </motion.span>

        <motion.h1 {...rise(0.08)} className="mt-6 text-[3rem] font-semibold leading-[0.98] tracking-tighter md:text-[5.25rem]">
          Find it once.
          <br />
          <span className="font-serif font-normal italic tracking-tight">Never miss it again.</span>
        </motion.h1>

        <motion.p {...rise(0.16)} className="mx-auto mt-6 max-w-[38rem] text-base leading-relaxed text-white/90 md:text-[19px]">
          Upload your resume once. Wayfind ranks internships, research programs, hackathons, scholarships, courses and
          coding contests by how well they fit you, and tells you when a new one shows up.
        </motion.p>

        <motion.div {...rise(0.24)} className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <Link
            href={signedIn ? "/dashboard" : "/signup"}
            className="group inline-flex h-[52px] items-center gap-2 rounded-2xl bg-[oklch(0.17_0.01_260)] px-6 text-[15px] font-semibold text-white shadow-[0_12px_30px_-12px_oklch(0.17_0.03_200/0.7)] transition-transform active:scale-[0.98]"
          >
            {signedIn ? "Open your dashboard" : "Create free account"}
            <ArrowRight size={16} weight="bold" className="transition-transform group-hover:translate-x-0.5" />
          </Link>
          <a
            href="#how"
            className="inline-flex h-[52px] items-center rounded-2xl bg-white px-6 text-[15px] font-semibold text-[oklch(0.2_0.01_260)] transition-transform active:scale-[0.98]"
          >
            See how it works
          </a>
        </motion.div>

        <motion.p {...rise(0.32)} className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-1 text-[13px] text-white/70">
          <span>Free to use</span>
          <span>Google or GitHub sign-in</span>
          <span>PDF or Word resume</span>
        </motion.p>
      </motion.div>

      {/* Hills + rising preview */}
      <div className="relative mt-10 h-[560px] md:mt-20 md:h-[680px]">
        <motion.svg
          aria-hidden="true"
          style={{ y: hillsBackY }}
          className="absolute inset-x-0 bottom-[150px] h-[320px] w-full md:h-[380px]"
          viewBox="0 0 1440 380"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="hill-back" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="oklch(0.74 0.1 150)" />
              <stop offset="1" stopColor="oklch(0.62 0.12 152)" />
            </linearGradient>
          </defs>
          <path d="M0 210 C 220 120, 420 110, 640 170 S 1020 90, 1220 120 S 1400 160, 1440 150 L1440 380 L0 380 Z" fill="url(#hill-back)" opacity="0.85" />
        </motion.svg>

        <motion.div
          style={{ y: mockY, scale: mockScale }}
          className="absolute inset-x-0 top-0 z-40 mx-auto w-[min(92vw,600px)] md:z-[25] origin-top drop-shadow-[0_30px_60px_oklch(0.3_0.08_160/0.35)]"
        >
          <FeedPreview listings={preview} />
        </motion.div>

        <motion.svg
          aria-hidden="true"
          style={{ y: hillsFrontY }}
          className="absolute inset-x-0 -bottom-[140px] z-20 h-[440px] w-full md:h-[500px]"
          viewBox="0 0 1440 500"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="hill-front" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="oklch(0.66 0.13 145)" />
              <stop offset="0.55" stopColor="oklch(0.55 0.13 148)" />
              <stop offset="1" stopColor="oklch(0.48 0.11 150)" />
            </linearGradient>
            <linearGradient id="hill-light" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="white" stopOpacity="0" />
              <stop offset="0.45" stopColor="white" stopOpacity="0.22" />
              <stop offset="1" stopColor="white" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M0 150 C 180 110, 330 60, 560 90 S 900 190, 1120 120 S 1360 70, 1440 90 L1440 500 L0 500 Z" fill="url(#hill-front)" />
          <path d="M0 150 C 180 110, 330 60, 560 90 S 900 190, 1120 120 S 1360 70, 1440 90 L1440 500 L0 500 Z" fill="url(#hill-light)" />
        </motion.svg>

        {/* Fade into the page */}
        <div aria-hidden="true" className="absolute inset-x-0 -bottom-px z-30 h-[300px] bg-gradient-to-b from-transparent via-bg/85 to-bg" />
      </div>
    </section>
  );
}
