"use client";

// Landing nav: a dark notch fixed to the top edge. Rounded bottom corners, and the
// top corners flare out into the page edge so the bar reads as part of the frame.
// It grows a touch on hover and casts a soft shadow once the page is scrolled.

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
];

function Flare({ side }: { side: "left" | "right" }) {
  return (
    <span
      aria-hidden="true"
      className="absolute top-0"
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
      className="fixed inset-x-0 top-0 z-50 flex justify-center"
    >
      <nav
        className={cn(
          "group relative flex h-[52px] w-[calc(100%-56px)] max-w-[760px] items-center justify-between gap-3 rounded-b-[18px] pl-3 pr-2 text-white transition-[height,box-shadow] duration-300 ease-out hover:h-[56px] sm:pl-3.5",
          scrolled && "shadow-[0_14px_34px_-14px_oklch(0.1_0.02_260/0.55)]",
        )}
        style={{ background: NAV_BG }}
        aria-label="Main"
      >
        <Flare side="left" />
        <Flare side="right" />

        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <LogoMark className="size-8 rounded-[0.6rem] ring-1 ring-white/15" />
          <span className="text-[17px] font-semibold tracking-tight">{SITE.name}</span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="rounded-lg px-2.5 py-1.5 text-[15px] text-white/55 transition-colors duration-200 hover:text-white"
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
              className="inline-flex h-9 items-center rounded-xl bg-white px-4 text-sm font-semibold text-[oklch(0.18_0.01_260)] transition-transform active:scale-[0.97]"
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
                className="inline-flex h-9 items-center rounded-xl bg-white px-4 text-sm font-semibold text-[oklch(0.18_0.01_260)] transition-transform active:scale-[0.97]"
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
