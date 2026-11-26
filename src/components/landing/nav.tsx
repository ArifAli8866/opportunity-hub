"use client";

// Landing nav: always-visible sticky full-width header pinned cleanly at top-0
// (never hides or disappears when scrolling up or down), with clear Log in and Register actions.

import { ArrowRight, List, X } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { LogoMark } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { SITE } from "@/lib/site";
import { useDialog } from "@/lib/use-dialog";

const noop = () => () => {};

const links = [
  { href: "#how", label: "How it works" },
  { href: "#categories", label: "Categories" },
  { href: "#faq", label: "FAQ" },
  { href: "#contact", label: "Contact" },
];

export function Nav() {
  const [menuOpen, setMenuOpen] = useState(false);
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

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
      target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      window.history.replaceState(null, "", href);
    });
  };

  return (
    <>
      <header className="sticky top-0 z-50 w-full">
        <nav
          className="flex h-[56px] w-full items-center justify-between gap-1.5 border-b border-border bg-surface/95 px-3 text-fg shadow-[0_6px_20px_-12px_oklch(0.18_0.02_250/0.16)] backdrop-blur-xl backdrop-saturate-150 dark:shadow-[0_8px_24px_-12px_rgba(0,0,0,0.55)] sm:h-[60px] sm:gap-3 sm:px-6 lg:px-10 xl:px-14"
          aria-label="Main"
        >
          {/* Left: Brand */}
          <Link href="/" className="flex shrink-0 items-center gap-1.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:gap-2.5">
            <LogoMark className="size-7 rounded-[0.55rem] ring-1 ring-border sm:size-8 sm:rounded-[0.6rem]" />
            <span className="text-[15px] font-semibold tracking-tight text-fg sm:text-[17px]">{SITE.name}</span>
          </Link>

          {/* Center: Section links */}
          <div className="hidden items-center gap-1 md:flex lg:gap-2">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="whitespace-nowrap rounded-lg px-3 py-1.5 text-[14.5px] font-medium text-fg-muted transition-colors duration-200 hover:bg-surface-2 hover:text-fg focus-visible:text-fg lg:text-[15px]"
              >
                {l.label}
              </a>
            ))}
          </div>

          {/* Right: Theme + clear Log in & Register buttons */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <ThemeToggle className="size-8 border-border bg-bg-subtle text-fg-muted hover:text-fg sm:size-9" />
            <Link
              href="/login"
              className="inline-flex h-8 items-center rounded-xl border border-border-strong bg-surface px-2.5 text-[12.5px] font-semibold text-fg transition-colors hover:bg-surface-2 active:scale-[0.98] sm:h-9 sm:px-4 sm:text-[13.5px]"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-8 items-center rounded-xl bg-fg px-2.5 text-[12.5px] font-semibold text-bg transition-[opacity,transform] hover:opacity-90 active:scale-[0.98] sm:h-9 sm:px-4 sm:text-[13.5px]"
            >
              Register
            </Link>
            <button
              ref={triggerRef}
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-controls="mobile-landing-nav"
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="grid size-8 shrink-0 place-items-center rounded-xl border border-border bg-bg-subtle text-fg transition-colors hover:bg-surface-2 sm:size-9 md:hidden"
            >
              {menuOpen ? <X size={17} weight="bold" /> : <List size={17} weight="bold" />}
            </button>
          </div>
        </nav>
      </header>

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
                      Register <ArrowRight size={14} weight="bold" />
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
