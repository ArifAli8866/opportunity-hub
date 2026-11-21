"use client";

// Landing nav: a dark notch fixed to the top edge. Rounded bottom corners, and the
// top corners flare out into the page edge so the bar reads as part of the frame.
// It grows a touch on hover and casts a soft shadow once the page is scrolled.
// Below md the notch would read as a heavy black slab, so phones get a lighter
// floating pill instead: inset from the edges, frosted, with a hairline ring.

import { motion, useMotionValueEvent, useScroll } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { LogoMark } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

const NAV_BG = "oklch(0.15 0.006 260)";
const R = 18;

const links = [
  { href: "#how", label: "How it works" },
  { href: "#categories", label: "Categories" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
  { href: "#contact", label: "Contact" },
];

function Flare({ side }: { side: "left" | "right" }) {
  return (
    <span
      aria-hidden="true"
      className="absolute top-0 hidden md:block"
      style={{
        width: R,
        height: R,
        [side === "left" ? "right" : "left"]: "100%",
        background: `radial-gradient(circle at ${side === "left" ? "0" : "100%"} 100%, transparent ${R - 0.5}px, ${NAV_BG} ${R}px)`,
      }}
    />
  );
}

export function Nav({ signedIn }: { signedIn: boolean }) {
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 12));

  return (
    <motion.header
      initial={{ y: -64 }}
      animate={{ y: 0 }}
      transition={{ type: "spring", stiffness: 140, damping: 20 }}
      className="fixed inset-x-0 top-0 z-50 flex justify-center pt-2.5 md:pt-0"
    >
      <nav
        className={cn(
          "group relative flex h-[50px] w-[calc(100%-24px)] max-w-[840px] items-center justify-between gap-3 rounded-2xl pl-2.5 pr-1.5 text-white ring-1 ring-white/10 backdrop-blur-xl backdrop-saturate-150 transition-[height,box-shadow] duration-300 ease-out",
          "bg-[oklch(0.17_0.01_260/0.82)] shadow-[0_10px_30px_-12px_oklch(0.1_0.02_260/0.45)]",
          "md:h-[52px] md:w-[calc(100%-56px)] md:rounded-none md:rounded-b-[18px] md:bg-[var(--nav-bg)] md:pl-3.5 md:pr-2 md:shadow-none md:ring-0 md:backdrop-blur-none md:hover:h-[56px]",
          scrolled && "md:shadow-[0_14px_34px_-14px_oklch(0.1_0.02_260/0.55)]",
        )}
        style={{ "--nav-bg": NAV_BG } as React.CSSProperties}
        aria-label="Main"
      >
        <Flare side="left" />
        <Flare side="right" />

        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <LogoMark className="size-[30px] rounded-[0.6rem] ring-1 ring-white/15 md:size-8" />
          <span className="text-[16px] font-semibold tracking-tight md:text-[17px]">{SITE.name}</span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[15px] text-white/55 transition-colors duration-200 hover:text-white"
            >
              {l.label}
            </a>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <ThemeToggle className="size-8 border-white/10 bg-white/5 text-white/70 hover:text-white" />
          {signedIn ? (
            <Link
              href="/dashboard"
              className="inline-flex h-[38px] items-center rounded-xl bg-white px-3.5 text-[13.5px] font-semibold text-[oklch(0.18_0.01_260)] transition-transform active:scale-[0.97] md:h-9 md:px-4 md:text-sm"
            >
              Dashboard
            </Link>
          ) : (
            <>
              <Link href="/login" className="hidden h-9 items-center px-3 text-sm font-medium text-white/70 transition-colors hover:text-white sm:inline-flex">
                Log in
              </Link>
              <Link
                href="/signup"
                className="inline-flex h-[38px] items-center rounded-xl bg-white px-3.5 text-[13.5px] font-semibold text-[oklch(0.18_0.01_260)] transition-transform active:scale-[0.97] md:h-9 md:px-4 md:text-sm"
              >
                Get started
              </Link>
            </>
          )}
        </div>
      </nav>
    </motion.header>
  );
}
