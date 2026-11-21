"use client";

// Dashboard sidebar: a floating dark panel (logo, search, MAIN links, EXPLORE
// categories on a tree line, profile card) that collapses to an icon rail.
// The active item keeps the shared-layout spring pill used before.
// The phone drawer reuses the same pieces and is portalled to <body> (the header's
// backdrop-filter would otherwise clip a fixed overlay to the 64px header).

import {
  Bell,
  BookmarkSimple,
  CaretDown,
  CaretLeft,
  CaretRight,
  House,
  List,
  MagnifyingGlass,
  SignOut,
  SquaresFour,
  UserCircle,
  X,
} from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { CategoryIcon } from "@/components/category-icon";
import { SearchBox } from "@/components/dashboard/search-box";
import { LogoMark } from "@/components/logo";
import { UserAvatar } from "@/components/user-avatar";
import { CATEGORY_META } from "@/lib/categories";
import { SITE } from "@/lib/site";
import { CATEGORIES } from "@/lib/types";
import { cn } from "@/lib/utils";

const PANEL_BG = "oklch(0.16 0.006 260)";
const SPRING = { type: "spring", stiffness: 380, damping: 32 } as const;

type NavItem = { href: string; label: string; icon: React.ReactNode; badge?: number };
type UserProps = { userId: string; name: string; avatarUrl?: string | null; avatarPreset?: string | null; plan: string };

// ---------------------------------------------------------------------------
// Collapsed state, remembered per browser (useSyncExternalStore keeps SSR safe).
// ---------------------------------------------------------------------------
const KEY = "wf-sidebar-collapsed";
const EVT = "wf-sidebar";
const subscribeCollapsed = (cb: () => void) => {
  window.addEventListener(EVT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVT, cb);
    window.removeEventListener("storage", cb);
  };
};
const readCollapsed = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};
function setCollapsed(v: boolean) {
  try {
    localStorage.setItem(KEY, v ? "1" : "0");
  } catch {}
  window.dispatchEvent(new Event(EVT));
}
const noopSubscribe = () => () => {};

function useNav(unread: number) {
  const path = usePathname();
  const main: NavItem[] = [
    { href: "/dashboard", label: "For you", icon: <House size={20} /> },
    { href: "/dashboard/saved", label: "Saved", icon: <BookmarkSimple size={20} /> },
    { href: "/dashboard/notifications", label: "Notifications", icon: <Bell size={20} />, badge: unread },
  ];
  const cats: NavItem[] = CATEGORIES.map((c) => ({
    href: `/dashboard/${c}`,
    label: CATEGORY_META[c].label,
    icon: <CategoryIcon category={c} className="size-[18px]" />,
  }));
  const isActive = (href: string) => (href === "/dashboard" ? path === href : path.startsWith(href));
  return { main, cats, isActive, inExplore: cats.some((c) => isActive(c.href)) };
}

function ActivePill({ id }: { id: string }) {
  return (
    <motion.span
      layoutId={id}
      transition={SPRING}
      className="absolute inset-0 rounded-xl bg-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] ring-1 ring-white/[0.08]"
    />
  );
}

function Badge({ n, dot = false }: { n: number; dot?: boolean }) {
  if (!n) return null;
  if (dot) return <span className="absolute right-2 top-2 size-2 rounded-full bg-accent ring-2 ring-[oklch(0.16_0.006_260)]" />;
  return (
    <span className="relative rounded-full bg-accent px-1.5 font-mono text-[10px] font-semibold leading-[18px] text-accent-fg">
      {n > 99 ? "99+" : n}
    </span>
  );
}

function SectionLabel({ children, collapsed }: { children: React.ReactNode; collapsed: boolean }) {
  return (
    <p className={cn("mb-2 text-[11px] font-medium uppercase tracking-[0.12em] text-white/40", collapsed ? "text-center" : "px-3")}>
      {children}
    </p>
  );
}

// ---------------------------------------------------------------------------
// Pieces shared by the desktop panel and the phone drawer
// ---------------------------------------------------------------------------
function MainLinks({ unread, collapsed, onNavigate, pillId }: { unread: number; collapsed: boolean; onNavigate?: () => void; pillId: string }) {
  const { main, isActive } = useNav(unread);
  return (
    <div className="grid gap-1">
      {main.map((i) => {
        const active = isActive(i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            onClick={onNavigate}
            title={collapsed ? i.label : undefined}
            className={cn(
              "relative flex h-11 items-center rounded-xl text-[15px] transition-colors",
              collapsed ? "justify-center" : "gap-3 px-3",
              active ? "text-white" : "text-white/55 hover:text-white",
            )}
          >
            {active && <ActivePill id={pillId} />}
            <span className="relative">{i.icon}</span>
            {!collapsed && <span className="relative flex-1 truncate">{i.label}</span>}
            {!collapsed && <Badge n={i.badge ?? 0} />}
            {collapsed && <Badge n={i.badge ?? 0} dot />}
          </Link>
        );
      })}
    </div>
  );
}

function ExploreTree({ unread, onNavigate, pillId }: { unread: number; onNavigate?: () => void; pillId: string }) {
  const { cats, isActive, inExplore } = useNav(unread);
  const [open, setOpen] = useState(true);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={cn(
          "relative flex h-11 w-full items-center gap-3 rounded-xl px-3 text-[15px] transition-colors",
          inExplore ? "text-white" : "text-white/55 hover:text-white",
        )}
      >
        <SquaresFour size={20} className="relative" />
        <span className="relative flex-1 text-left">Explore</span>
        <motion.span animate={{ rotate: open ? 0 : -90 }} transition={SPRING} className="relative text-white/40">
          <CaretDown size={13} weight="bold" />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
            className="overflow-hidden"
          >
            <div className="relative ml-[21px] grid gap-0.5 pb-1 pl-4 pt-0.5">
              {/* tree trunk */}
              <span aria-hidden="true" className="absolute bottom-[21px] left-0 top-0 w-px bg-white/[0.12]" />
              {cats.map((c) => {
                const active = isActive(c.href);
                return (
                  <Link
                    key={c.href}
                    href={c.href}
                    onClick={onNavigate}
                    className={cn(
                      "relative flex h-[38px] items-center gap-2.5 rounded-xl px-3 text-[13.5px] transition-colors",
                      active ? "text-white" : "text-white/55 hover:text-white",
                    )}
                  >
                    {/* elbow from the trunk */}
                    <span aria-hidden="true" className="absolute -left-4 top-0 h-1/2 w-3 rounded-bl-[8px] border-b border-l border-white/[0.12]" />
                    {active && <ActivePill id={pillId} />}
                    <span className="relative opacity-80">{c.icon}</span>
                    <span className="relative truncate">{c.label}</span>
                  </Link>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Collapsed rail: the Explore icon opens a flyout with the categories, like the reference. */
function ExploreRail({ unread, pillId }: { unread: number; pillId: string }) {
  const { cats, isActive, inExplore } = useNav(unread);
  const [open, setOpen] = useState(false);
  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Explore categories"
        aria-expanded={open}
        className={cn(
          "relative flex h-11 w-full items-center justify-center rounded-xl transition-colors",
          inExplore ? "text-white" : "text-white/55 hover:text-white",
        )}
      >
        {inExplore && <ActivePill id={pillId} />}
        <SquaresFour size={20} className="relative" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, x: -6, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -6, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="absolute left-full top-0 z-50 pl-3"
          >
            <div
              className="grid w-52 gap-0.5 rounded-2xl p-1.5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.6)] ring-1 ring-white/[0.08]"
              style={{ background: PANEL_BG }}
            >
              {cats.map((c) => {
                const active = isActive(c.href);
                return (
                  <Link
                    key={c.href}
                    href={c.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "relative flex h-9 items-center gap-2.5 rounded-xl px-3 text-[13.5px] transition-colors",
                      active ? "bg-white/[0.07] text-white ring-1 ring-white/[0.08]" : "text-white/60 hover:text-white",
                    )}
                  >
                    <span className="opacity-80">{c.icon}</span>
                    {c.label}
                  </Link>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ProfileCard({ user, collapsed, onNavigate }: { user: UserProps; collapsed: boolean; onNavigate?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Account menu"
        className={cn(
          "flex w-full items-center rounded-2xl ring-1 ring-white/[0.1] transition-colors hover:bg-white/[0.04]",
          collapsed ? "justify-center p-1.5" : "gap-3 p-2 pr-3",
        )}
      >
        <UserAvatar seed={user.userId} name={user.name} avatarUrl={user.avatarUrl} preset={user.avatarPreset} size={collapsed ? 40 : 42} className="rounded-xl" />
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1 text-left leading-tight">
              <span className="block truncate text-[15px] font-medium text-white">{user.name}</span>
              <span className="mt-0.5 block text-[11px] uppercase tracking-[0.1em] text-white/45">{user.plan} plan</span>
            </span>
            <motion.span animate={{ rotate: open ? 180 : 0 }} transition={SPRING} className="text-white/45">
              <CaretDown size={14} weight="bold" />
            </motion.span>
          </>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <>
            <button type="button" aria-label="Close menu" className="fixed inset-0 z-40 cursor-default" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className={cn(
                "absolute z-50 grid w-52 gap-0.5 rounded-2xl p-1.5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.6)] ring-1 ring-white/[0.08]",
                collapsed ? "bottom-0 left-full ml-3" : "bottom-full left-0 mb-2",
              )}
              style={{ background: PANEL_BG }}
            >
              <Link
                href="/dashboard/profile"
                onClick={() => {
                  setOpen(false);
                  onNavigate?.();
                }}
                className="flex h-10 items-center gap-2.5 rounded-xl px-3 text-sm text-white/75 hover:bg-white/[0.06] hover:text-white"
              >
                <UserCircle size={18} /> Profile
              </Link>
              <form action="/auth/signout" method="post">
                <button className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-sm text-white/75 hover:bg-white/[0.06] hover:text-white">
                  <SignOut size={18} /> Sign out
                </button>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Opens the header search (Ctrl/⌘ K works anywhere in the dashboard). */
function focusHeaderSearch() {
  const input = document.querySelector<HTMLInputElement>('header input[aria-label="Search"]');
  input?.focus();
  input?.select();
}

// ---------------------------------------------------------------------------
// Desktop panel
// ---------------------------------------------------------------------------
export function Sidebar({ unread, ...user }: { unread: number } & UserProps) {
  const collapsed = useSyncExternalStore(subscribeCollapsed, readCollapsed, () => false);
  const mac = useSyncExternalStore(noopSubscribe, () => /Mac|iPhone|iPad/.test(navigator.platform), () => false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        focusHeaderSearch();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 92 : 284 }}
      transition={{ type: "spring", stiffness: 300, damping: 34 }}
      className="sticky top-0 z-40 hidden h-dvh shrink-0 p-3 lg:block"
    >
      <div
        className="relative flex h-full flex-col rounded-[26px] text-white shadow-[0_24px_60px_-28px_rgba(0,0,0,0.55)] ring-1 ring-white/[0.06]"
        style={{ background: PANEL_BG }}
      >
        {/* Collapse handle on the edge */}
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="absolute -right-3 top-[38px] z-10 grid size-6 place-items-center rounded-full text-white/70 ring-1 ring-white/[0.12] transition-colors hover:text-white"
          style={{ background: "oklch(0.24 0.008 260)" }}
        >
          {collapsed ? <CaretRight size={11} weight="bold" /> : <CaretLeft size={11} weight="bold" />}
        </button>

        {/* Logo */}
        <Link href="/dashboard" className={cn("flex h-[76px] shrink-0 items-center gap-2.5", collapsed ? "justify-center" : "px-6")}>
          <LogoMark className="size-8 rounded-[0.6rem] ring-1 ring-white/15" />
          <AnimatePresence initial={false}>
            {!collapsed && (
              <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-[17px] font-semibold tracking-tight">
                {SITE.name}
              </motion.span>
            )}
          </AnimatePresence>
        </Link>

        {/* Search */}
        <div className={cn("shrink-0", collapsed ? "px-3" : "px-4")}>
          <button
            type="button"
            onClick={focusHeaderSearch}
            aria-label="Search"
            title={collapsed ? "Search" : undefined}
            className={cn(
              "flex h-12 w-full items-center rounded-2xl text-white/55 ring-1 ring-white/[0.12] transition-colors hover:text-white",
              collapsed ? "justify-center" : "gap-3 pl-4 pr-2",
            )}
          >
            <MagnifyingGlass size={19} />
            {!collapsed && (
              <>
                <span className="flex-1 text-left text-[15px]">Search</span>
                <kbd className="grid h-7 min-w-7 place-items-center rounded-lg bg-white/[0.06] px-1.5 font-sans text-xs ring-1 ring-white/[0.1]">{mac ? "⌘" : "Ctrl"}</kbd>
                <kbd className="grid size-7 place-items-center rounded-lg bg-white/[0.06] font-sans text-xs ring-1 ring-white/[0.1]">K</kbd>
              </>
            )}
          </button>
        </div>

        {/* Links */}
        <div
          className={cn(
            "mt-6 min-h-0 flex-1",
            // The rail fits without scrolling; overflow must stay visible there so the Explore flyout isn't clipped.
            collapsed ? "overflow-visible px-3" : "overflow-y-auto px-4",
          )}
        >
          <SectionLabel collapsed={collapsed}>Main</SectionLabel>
          <MainLinks unread={unread} collapsed={collapsed} pillId="nav-active" />
          <div className="my-5 h-px bg-white/[0.08]" />
          <SectionLabel collapsed={collapsed}>{collapsed ? "More" : "Explore"}</SectionLabel>
          {collapsed ? <ExploreRail unread={unread} pillId="nav-active" /> : <ExploreTree unread={unread} pillId="nav-active" />}
        </div>

        {/* Profile */}
        <div className={cn("shrink-0 pb-4 pt-3", collapsed ? "px-3" : "px-4")}>
          <ProfileCard user={user} collapsed={collapsed} />
        </div>
      </div>
    </motion.aside>
  );
}

// ---------------------------------------------------------------------------
// Phone drawer
// ---------------------------------------------------------------------------
export function MobileNav({ unread, ...user }: { unread: number } & UserProps) {
  const [open, setOpen] = useState(false);
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const close = () => setOpen(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        className="grid size-9 place-items-center rounded-xl border border-border bg-surface text-fg-muted lg:hidden"
      >
        <List size={18} />
      </button>
      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && (
              <div className="fixed inset-0 z-50 lg:hidden">
                <motion.div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} />
                <motion.div
                  initial={{ x: "-105%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "-105%" }}
                  transition={{ type: "spring", stiffness: 280, damping: 32 }}
                  className="absolute inset-y-2 left-2 flex w-[min(19rem,86vw)] flex-col rounded-[26px] text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.6)] ring-1 ring-white/[0.06]"
                  style={{ background: PANEL_BG }}
                >
                  <div className="flex h-[72px] shrink-0 items-center justify-between px-5">
                    <Link href="/dashboard" onClick={close} className="flex items-center gap-2.5">
                      <LogoMark className="size-8 rounded-[0.6rem] ring-1 ring-white/15" />
                      <span className="text-[17px] font-semibold tracking-tight">{SITE.name}</span>
                    </Link>
                    <button type="button" onClick={close} aria-label="Close menu" className="grid size-9 place-items-center rounded-xl text-white/60 hover:text-white">
                      <X size={18} />
                    </button>
                  </div>
                  <div className="shrink-0 px-4">
                    <SearchBox
                      onSearch={close}
                      className="flex h-12 max-w-none flex-none rounded-2xl border-white/[0.12] bg-transparent text-white [&_input]:placeholder:text-white/45 [&_select]:bg-white/[0.08] [&_select]:text-white/70 md:hidden"
                    />
                  </div>
                  <div className="mt-5 min-h-0 flex-1 overflow-y-auto px-4">
                    <SectionLabel collapsed={false}>Main</SectionLabel>
                    <MainLinks unread={unread} collapsed={false} onNavigate={close} pillId="nav-active-mobile" />
                    <div className="my-5 h-px bg-white/[0.08]" />
                    <SectionLabel collapsed={false}>Explore</SectionLabel>
                    <ExploreTree unread={unread} onNavigate={close} pillId="nav-active-mobile" />
                  </div>
                  <div className="shrink-0 px-4 pb-4 pt-3">
                    <ProfileCard user={user} collapsed={false} onNavigate={close} />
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
