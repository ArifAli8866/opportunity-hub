"use client";

// Landing nav: always-visible sticky header (never hides on scroll). Translucent over the page,
// with a hairline that appears once the page has scrolled. Section links show which section
// you are in with a pill that slides between them.

import { ArrowRight, List, X } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { CONTAINER } from "@/components/landing/section-heading";
import { scrollToSection } from "@/components/landing/smooth-scroll";
import { LogoMark } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { SITE } from "@/lib/site";
import { useDialog } from "@/lib/use-dialog";
import { cn } from "@/lib/utils";

const noop = () => () => {};

const links = [
  { href: "#how", label: "How it works" },
  { href: "#sources", label: "Sources" },
  { href: "#categories", label: "Categories" },
  { href: "#faq", label: "FAQ" },
];

/** Which section is under the nav, and whether the page has scrolled at all. */
function useSectionSpy() {
  const [current, setCurrent] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const els = links.map((l) => document.querySelector<HTMLElement>(l.href)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setCurrent(`#${e.target.id}`);
      },
      // A thin band just below the nav: whichever section crosses it is current.
      { rootMargin: "-80px 0px -75% 0px" },
    );
    els.forEach((el) => io.observe(el));
    const top = document.getElementById("hero-title");
    const io2 = new IntersectionObserver(([e]) => {
      setScrolled(!e.isIntersecting);
      if (e.isIntersecting) setCurrent(null);
    });
    if (top) io2.observe(top);
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      io2.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);
  return { current, scrolled };
}

export function Nav() {
  const [menuOpen, setMenuOpen] = useState(false);
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const { current, scrolled } = useSectionSpy();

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
      scrollToSection(target);
      window.history.replaceState(null, "", href);
    });
  };

  return (
    <>
      <header className="sticky top-0 z-50 w-full">
        <nav
          className={cn(
            "flex h-16 w-full items-center border-b bg-bg/95 transition-[border-color,box-shadow] duration-300",
            scrolled
              ? "border-border shadow-[0_8px_24px_-18px_oklch(0.2_0.03_155/0.35)] dark:shadow-[0_8px_24px_-16px_rgba(0,0,0,0.6)]"
              : "border-transparent",
          )}
          aria-label="Main"
        >
          <div className={cn(CONTAINER, "flex items-center justify-between gap-3")}>
            <Link href="/" className="flex shrink-0 items-center gap-2.5 rounded-lg">
              <LogoMark className="size-9 rounded-[0.65rem]" />
              <span className="text-[19px] font-semibold tracking-[-0.02em] text-fg">{SITE.name}</span>
            </Link>

            <div className="hidden items-center rounded-full border border-border bg-surface/80 p-1 shadow-[0_1px_2px_oklch(0.25_0.03_155/0.05)] md:flex lg:p-1.5">
              {links.map((l) => {
                const on = current === l.href;
                return (
                  <a
                    key={l.href}
                    href={l.href}
                    onClick={(e) => handleAnchorClick(e, l.href)}
                    aria-current={on ? "location" : undefined}
                    className={cn(
                      "relative isolate whitespace-nowrap rounded-full px-3.5 py-1.5 text-[14.5px] font-medium transition-colors duration-200 lg:px-5 lg:py-2 lg:text-[15.5px]",
                      on ? "text-accent-ink dark:text-accent" : "text-fg/75 hover:text-fg",
                    )}
                  >
                    {on && (
                      <motion.span
                        layoutId="nav-pill"
                        transition={{ type: "spring", stiffness: 500, damping: 40 }}
                        className="absolute inset-0 -z-10 rounded-full bg-accent-soft ring-1 ring-accent/25"
                      />
                    )}
                    {l.label}
                  </a>
                );
              })}
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
              <ThemeToggle className="size-10 rounded-full border-border bg-transparent text-fg/75 hover:text-fg" />
              <Link
                href="/login"
                className="hidden h-10 items-center rounded-full px-4 text-[15px] font-medium text-fg/80 transition-colors hover:text-fg lg:inline-flex"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="inline-flex h-10 items-center rounded-full bg-fg px-4 text-[14.5px] font-semibold text-bg shadow-[0_8px_20px_-12px_oklch(0.3_0.05_155/0.55)] transition-[opacity,transform] duration-200 hover:opacity-90 active:scale-[0.98] sm:px-5 lg:text-[15px]"
              >
                Get started
              </Link>
              <button
                ref={triggerRef}
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-expanded={menuOpen}
                aria-controls="mobile-landing-nav"
                aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
                className="grid size-9 shrink-0 place-items-center rounded-full border border-border text-fg transition-colors hover:bg-surface-2 md:hidden"
              >
                {menuOpen ? <X size={17} weight="bold" /> : <List size={17} weight="bold" />}
              </button>
            </div>
          </div>
        </nav>
      </header>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {menuOpen && (
              <div className="landing fixed inset-0 z-[60] bg-transparent md:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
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
                  className="absolute inset-x-0 top-0 flex max-h-[100dvh] flex-col overflow-y-auto rounded-b-[1.5rem] border-b border-border bg-surface/98 p-4 text-fg shadow-[0_24px_60px_-16px_rgba(0,0,0,0.35)] backdrop-blur-xl outline-none"
                >
                  <div className="flex items-center justify-between border-b border-border pb-3">
                    <Link href="/" onClick={closeMenu} className="flex items-center gap-2.5">
                      <LogoMark className="size-8 rounded-[0.6rem] ring-1 ring-border" />
                      <span className="text-[16px] font-semibold tracking-tight">{SITE.name}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={closeMenu}
                      aria-label="Close navigation menu"
                      className="grid size-10 place-items-center rounded-xl border border-border bg-bg-subtle text-fg-muted hover:bg-surface-2 hover:text-fg"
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
                        className="flex min-h-[44px] items-center justify-between rounded-xl px-3.5 text-[15px] font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
                      >
                        <span>{l.label}</span>
                        <ArrowRight size={14} className="text-fg-subtle" aria-hidden="true" />
                      </a>
                    ))}
                  </nav>

                  <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-4">
                    <Link
                      href="/login"
                      onClick={closeMenu}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border-strong bg-surface px-4 text-sm font-semibold text-fg hover:bg-surface-2"
                    >
                      Log in
                    </Link>
                    <Link
                      href="/signup"
                      onClick={closeMenu}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-fg px-4 text-sm font-semibold text-bg"
                    >
                      Get started <ArrowRight size={14} weight="bold" />
                    </Link>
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
