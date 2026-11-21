"use client";

// Pricing: one centred card over a tall accent gradient. A notch tab hangs from the
// card's top edge, a segmented switch slides a dark pill between plans, and the price,
// quota bar and checklist blur-swap when the plan changes.

import { ArrowRight, Check } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { LogoMark } from "@/components/logo";
import { cn } from "@/lib/utils";

type Plan = {
  id: string;
  label: string;
  price: string;
  per: string;
  quotaLabel: string;
  quotaValue: string;
  quota: number;
  features: string[];
  cta: string;
};

const PLANS: Plan[] = [
  {
    id: "free",
    label: "Free",
    price: "$0",
    per: "forever",
    quotaLabel: "AI fit analyses",
    quotaValue: "5 per day",
    quota: 0.18,
    features: [
      "All seven categories, every source",
      "Resume analysis with Gemini",
      "Match scores for every listing",
      "In-app notifications for new matches",
      "Save and track applications",
    ],
    cta: "Start free",
  },
  {
    id: "pro",
    label: "Pro",
    price: "$4",
    per: "per month",
    quotaLabel: "AI fit analyses",
    quotaValue: "Unlimited",
    quota: 1,
    features: [
      "Everything in Free",
      "Unlimited AI fit analyses",
      "Daily email digest of new matches",
      "Deadline reminders",
      "Resume feedback per opportunity",
    ],
    cta: "Join and get notified",
  },
];

const spring = { type: "spring", stiffness: 380, damping: 32 } as const;
const blurSwap = {
  initial: { opacity: 0, filter: "blur(8px)", y: 6 },
  animate: { opacity: 1, filter: "blur(0px)", y: 0 },
  exit: { opacity: 0, filter: "blur(8px)", y: -6 },
};

function Rise({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24, filter: "blur(10px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "-12% 0px" }}
      transition={{ type: "spring", stiffness: 90, damping: 20, delay }}
    >
      {children}
    </motion.div>
  );
}

export function PricingSection({ signedIn = false }: { signedIn?: boolean }) {
  const [planId, setPlanId] = useState("free");
  const plan = PLANS.find((p) => p.id === planId) ?? PLANS[0];

  return (
    <section id="pricing" aria-labelledby="pricing-title" className="relative isolate scroll-mt-20 overflow-hidden pt-24 md:pt-32">
      {/* Tall accent wash behind the card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 top-[22%] -z-10 [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]"
        style={{
          background:
            "linear-gradient(to bottom, var(--bg) 0%, color-mix(in oklab, var(--accent) 22%, var(--bg)) 18%, color-mix(in oklab, var(--accent) 70%, var(--bg)) 40%, var(--accent) 56%, var(--accent-ink) 70%, color-mix(in oklab, var(--accent) 30%, var(--bg)) 86%, var(--bg) 100%)",
        }}
      />

      <div className="mx-auto max-w-2xl px-4 text-center">
        <Rise>
          <h2 id="pricing-title" className="text-4xl font-semibold leading-[1.02] tracking-tighter md:text-6xl">
            One feed.
            <br />
            Free to start.
          </h2>
        </Rise>
        <Rise delay={0.08}>
          <p className="mx-auto mt-5 max-w-md text-lg leading-relaxed text-fg-muted">
            Every category and every source, no card needed. Pro adds unlimited AI and email alerts.
          </p>
        </Rise>
        <Rise delay={0.14}>
          <p className="mt-4 text-xs text-fg-subtle">Pro is coming soon. Join free now and we’ll let you know the day it’s ready.</p>
        </Rise>
      </div>

      <Rise delay={0.2} className="relative mx-auto mt-20 w-full max-w-[420px] px-4 md:mt-28">
        <div className="relative rounded-[2.5rem] bg-surface px-6 pb-8 pt-16 shadow-[0_30px_80px_-30px_oklch(0.2_0.05_162/0.45)] sm:px-10 sm:pb-10">
          {/* Notch */}
          <div className="absolute left-1/2 top-0 flex h-12 -translate-x-1/2 items-center gap-2.5 whitespace-nowrap rounded-b-[1.25rem] bg-fg pl-2 pr-5 text-sm font-medium text-bg">
            <LogoMark className="size-8 rounded-[0.6rem] ring-1 ring-bg/15" />
            Wayfind for students
          </div>

          {/* Plan switch */}
          <div role="tablist" aria-label="Plan" className="grid grid-cols-2 rounded-xl bg-bg-subtle p-1">
            {PLANS.map((p) => {
              const on = p.id === planId;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => setPlanId(p.id)}
                  className={cn(
                    "relative h-9 rounded-[0.6rem] text-sm font-medium transition-colors duration-200",
                    on ? "text-bg" : "text-fg-muted hover:text-fg",
                  )}
                >
                  {on && <motion.span layoutId="plan-pill" transition={spring} className="absolute inset-0 rounded-[0.6rem] bg-fg" />}
                  <span className="relative">{p.label}</span>
                </button>
              );
            })}
          </div>

          {/* Price */}
          <div className="relative mt-6 flex h-[88px] items-center justify-center">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p key={plan.id} {...blurSwap} transition={{ duration: 0.28 }} className="flex items-baseline gap-2">
                <span className="text-7xl font-semibold tracking-tighter">{plan.price}</span>
                <span className="text-base font-medium text-fg-subtle">{plan.per}</span>
              </motion.p>
            </AnimatePresence>
          </div>

          {/* Quota box */}
          <div className="mt-5 rounded-2xl bg-bg-subtle px-4 py-3.5 text-left">
            <div className="flex items-center justify-between text-sm font-medium">
              <span>{plan.quotaLabel}</span>
              {plan.id === "pro" && (
                <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-ink">Coming soon</span>
              )}
            </div>
            <div className="mt-2 flex items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-border">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-accent/70 to-accent"
                  initial={false}
                  animate={{ width: `${plan.quota * 100}%` }}
                  transition={{ type: "spring", stiffness: 120, damping: 22 }}
                />
              </div>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={plan.id} {...blurSwap} transition={{ duration: 0.22 }} className="text-xs text-fg-subtle">
                  {plan.quotaValue}
                </motion.span>
              </AnimatePresence>
            </div>
          </div>

          {/* Features */}
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.ul key={plan.id} className="mt-6 grid gap-3.5 text-left" initial="initial" animate="animate" exit="exit">
              {plan.features.map((f, i) => (
                <motion.li
                  key={f}
                  variants={blurSwap}
                  transition={{ duration: 0.26, delay: i * 0.035 }}
                  className="flex items-center gap-3 text-[15px]"
                >
                  <span className="grid size-5 shrink-0 place-items-center rounded-full border border-border-strong text-fg-subtle">
                    <Check size={10} weight="bold" />
                  </span>
                  {f}
                </motion.li>
              ))}
            </motion.ul>
          </AnimatePresence>

          {/* CTA */}
          <Link
            href={signedIn ? "/dashboard" : "/signup"}
            className="group mt-8 flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-fg text-[15px] font-semibold text-bg transition-transform active:scale-[0.98]"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={signedIn ? "dash" : plan.id} {...blurSwap} transition={{ duration: 0.22 }}>
                {signedIn ? "Open your dashboard" : plan.cta}
              </motion.span>
            </AnimatePresence>
            <ArrowRight size={16} weight="bold" className="transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        <p className="mx-auto mt-8 max-w-sm pb-24 text-center text-sm leading-relaxed text-fg-muted md:pb-32">
          Prices in USD. Pro billing isn’t live yet, so nobody is charged today.
        </p>
      </Rise>
    </section>
  );
}
