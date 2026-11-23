"use client";

// Landing nav: a dark notch fixed to the top edge on md+, and a compact floating pill
// on phones with an accessible navigation drawer containing every section link and Log in.

import { ArrowRight, List, X } from "@phosphor-icons/react";
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import Link from "next/link";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { LogoMark } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { SITE } from "@/lib/site";
import { useDialog } from "@/lib/use-dialog";
import { useHeaderVisible } from "@/lib/use-scroll-direction";
import { cn } from "@/lib/utils";

const NAV_BG = "oklch(0.15 0.006 260)";
const R = 18;
const noop = () => () => {};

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
  const [menuOpen, setMenuOpen] = useState(false);
  const reduced = useReducedMotion();
  const visible = useHeaderVisible({ pinned: menuOpen });
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 12));

  const closeMenu = useCallback(() => setMenuOpen(false), []);

  useDialog({
    open: menuOpen,
    onClose: closeMenu,
    containerRef: drawerRef,
    returnFocusRef: triggerRef,
    lockScroll: true,
    trapFocus: true,
    restoreFocus: true,
  });

  const handleAnchorClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (!href.startsWith("#")) {
      closeMenu();
      return;
    }
    e.preventDefault();
    closeMenu();
    // Wait one tick so body scroll lock releases before scrolling to the section.
    requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>(href);
      if (!target) return;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (window.__lenis && !reduced) {
        window.__lenis.scrollTo(target, { offset: -72 });
      } else {
        target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      }
      window.history.replaceState(null, "", href);
    });
  };

  return (
    <>
      <motion.header
        initial={reduced ? false : { y: -64 }}
        animate={{ y: visible ? 0 : "-110%" }}
        transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 30 }}
        data-header-visible={visible ? "true" : "false"}
        className="fixed inset-x-0 top-0 z-50 flex justify-center pt-0 has-[:focus-visible]:!translate-y-0"
      >
        <nav
          className={cn(
            "group relative flex h-[54px] w-full items-center justify-between gap-2 rounded-none border-b border-white/10 px-3 text-white backdrop-blur-xl backdrop-saturate-150 transition-[height,box-shadow] duration-300 ease-out",
            "bg-[oklch(0.16_0.008_260/0.92)] shadow-[0_10px_30px_-14px_oklch(0.1_0.02_260/0.5)]",
            "md:h-[52px] md:w-[calc(100%-56px)] md:max-w-[840px] md:gap-3 md:rounded-b-[18px] md:border-b-0 md:bg-[var(--nav-bg)] md:pl-3.5 md:pr-2 md:shadow-none md:backdrop-blur-none md:hover:h-[56px]",
            scrolled && "md:shadow-[0_14px_34px_-14px_oklch(0.1_0.02_260/0.55)]",
          )}
          style={{ "--nav-bg": NAV_BG } as React.CSSProperties}
          aria-label="Main"
        >
          <Flare side="left" />
          <Flare side="right" />

          <Link href="/" className="flex shrink-0 items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:gap-2.5">
            <LogoMark className="size-[30px] rounded-[0.6rem] ring-1 ring-white/15 md:size-8" />
            <span className="text-[16px] font-semibold tracking-tight md:text-[17px]">{SITE.name}</span>
          </Link>

          <div className="hidden items-center gap-1 md:flex">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[15px] text-white/65 transition-colors duration-200 hover:text-white focus-visible:text-white"
              >
                {l.label}
              </a>
            ))}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <ThemeToggle className="size-9 border-white/10 bg-white/5 text-white/75 hover:text-white md:size-8" />
            {signedIn ? (
              <Link
                href="/dashboard"
                className="inline-flex h-9 items-center rounded-xl bg-white px-3 text-[13px] font-semibold text-[oklch(0.18_0.01_260)] transition-transform active:scale-[0.97] sm:px-3.5 sm:text-[13.5px] md:px-4 md:text-sm"
              >
                Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden h-9 items-center rounded-lg px-3 text-sm font-medium text-white/75 transition-colors hover:text-white md:inline-flex"
                >
                  Log in
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex h-9 items-center rounded-xl bg-white px-3 text-[13px] font-semibold text-[oklch(0.18_0.01_260)] transition-transform active:scale-[0.97] sm:px-3.5 sm:text-[13.5px] md:px-4 md:text-sm"
                >
                  Get started
                </Link>
              </>
            )}
            <button
              ref={triggerRef}
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-controls="mobile-landing-nav"
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="grid size-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/85 transition-colors hover:bg-white/10 hover:text-white md:hidden"
            >
              {menuOpen ? <X size={18} weight="bold" /> : <List size={18} weight="bold" />}
            </button>
          </div>
        </nav>
      </motion.header>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {menuOpen && (
              <div className="fixed inset-0 z-[60] md:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
                <motion.div
                  className="absolute inset-0 bg-black/50 backdrop-blur-[3px]"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={closeMenu}
                />
                <motion.div
                  ref={drawerRef}
                  id="mobile-landing-nav"
                  tabIndex={-1}
                  initial={{ opacity: 0, y: -16, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -12, scale: 0.98 }}
                  transition={{ type: "spring", stiffness: 360, damping: 30 }}
                  className="absolute inset-x-0 top-0 flex max-h-[100dvh] flex-col overflow-y-auto rounded-b-[1.5rem] border-b border-white/12 bg-[oklch(0.16_0.01_260/0.98)] p-4 text-white shadow-[0_24px_60px_-16px_rgba(0,0,0,0.65)] backdrop-blur-xl outline-none"
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <Link href="/" onClick={closeMenu} className="flex items-center gap-2.5">
                      <LogoMark className="size-8 rounded-[0.6rem] ring-1 ring-white/15" />
                      <span className="text-[16px] font-semibold tracking-tight">{SITE.name}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={closeMenu}
                      aria-label="Close navigation menu"
                      className="grid size-10 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white"
                    >
                      <X size={18} weight="bold" />
                    </button>
                  </div>

                  <nav aria-label="Mobile navigation" className="mt-3 grid gap-1">
                    {links.map((l) => (
                      <a
                        key={l.href}
                        href={l.href}
                        onClick={(e) => handleAnchorClick(e, l.href)}
                        className="flex min-h-[44px] items-center justify-between rounded-xl px-3.5 text-[15px] font-medium text-white/85 transition-colors hover:bg-white/[0.08] hover:text-white"
                      >
                        <span>{l.label}</span>
                        <ArrowRight size={14} className="text-white/40" aria-hidden="true" />
                      </a>
                    ))}
                  </nav>

                  <div className="mt-4 grid gap-2 border-t border-white/10 pt-4">
                    {signedIn ? (
                      <Link
                        href="/dashboard"
                        onClick={closeMenu}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-[oklch(0.18_0.01_260)]"
                      >
                        Open dashboard <ArrowRight size={15} weight="bold" />
                      </Link>
                    ) : (
                      <>
                        <Link
                          href="/login"
                          onClick={closeMenu}
                          className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] px-4 text-sm font-medium text-white hover:bg-white/[0.12]"
                        >
                          Log in
                        </Link>
                        <Link
                          href="/signup"
                          onClick={closeMenu}
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-[oklch(0.18_0.01_260)]"
                        >
                          Get started free <ArrowRight size={15} weight="bold" />
                        </Link>
                      </>
                    )}
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
