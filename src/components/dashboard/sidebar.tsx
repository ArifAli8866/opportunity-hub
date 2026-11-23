"use client";

// Dashboard sidebar: floating panel that collapses to an icon rail on lg+,
// and an accessible portalled drawer on mobile/tablet with focus trapping,
// Escape handling, background scroll locking, and focus restoration.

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
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { CategoryIcon } from "@/components/category-icon";
import { LogoMark } from "@/components/logo";
import { UserAvatar } from "@/components/user-avatar";
import { CATEGORY_META } from "@/lib/categories";
import { onNotificationSync } from "@/lib/client-events";
import { SITE } from "@/lib/site";
import { CATEGORIES } from "@/lib/types";
import { useDialog } from "@/lib/use-dialog";
import { cn } from "@/lib/utils";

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

function useSyncedUnread(initialUnread: number) {
  const [prevInitial, setPrevInitial] = useState(initialUnread);
  const [unread, setUnread] = useState(initialUnread);
  if (prevInitial !== initialUnread) {
    setPrevInitial(initialUnread);
    setUnread(initialUnread);
  }
  useEffect(() => {
    return onNotificationSync((detail) => {
      if (detail.kind === "mark-all") setUnread(0);
      else if (detail.kind === "set-unread") setUnread(Math.max(0, detail.unread));
      else if (detail.kind === "mark-ids") setUnread((u) => Math.max(0, u - detail.ids.length));
    });
  }, []);
  return unread;
}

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
      className="absolute inset-0 rounded-xl bg-surface-2 shadow-[0_1px_2px_oklch(0.2_0.01_260/0.06)] ring-1 ring-border"
    />
  );
}

function Badge({ n, dot = false }: { n: number; dot?: boolean }) {
  if (!n) return null;
  if (dot) return <span aria-hidden="true" className="absolute right-2 top-2 size-2 rounded-full bg-accent ring-2 ring-surface" />;
  return (
    <span className="relative rounded-full bg-accent px-1.5 font-mono text-[10px] font-semibold leading-[18px] text-accent-fg">
      {n > 99 ? "99+" : n}
    </span>
  );
}

function SectionLabel({ children, collapsed }: { children: React.ReactNode; collapsed: boolean }) {
  return (
    <p className={cn("mb-2 text-[11px] font-medium uppercase tracking-[0.12em] text-fg-subtle", collapsed ? "text-center" : "px-3")}>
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
        const accessibleName = i.badge ? `${i.label} (${i.badge} unread)` : i.label;
        return (
          <Link
            key={i.href}
            href={i.href}
            onClick={onNavigate}
            aria-label={collapsed ? accessibleName : undefined}
            aria-current={active ? "page" : undefined}
            title={collapsed ? accessibleName : undefined}
            className={cn(
              "relative flex h-11 items-center rounded-xl text-[15px] transition-colors",
              collapsed ? "justify-center" : "gap-3 px-3",
              active ? "font-medium text-fg" : "text-fg-muted hover:text-fg",
            )}
          >
            {active && <ActivePill id={pillId} />}
            <span className="relative" aria-hidden="true">{i.icon}</span>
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
  const listId = `${pillId}-explore-list`;
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={listId}
        className={cn(
          "relative flex h-11 w-full items-center gap-3 rounded-xl px-3 text-[15px] transition-colors",
          inExplore ? "font-medium text-fg" : "text-fg-muted hover:text-fg",
        )}
      >
        <SquaresFour size={20} className="relative" aria-hidden="true" />
        <span className="relative flex-1 text-left">Explore</span>
        <motion.span animate={{ rotate: open ? 0 : -90 }} transition={SPRING} className="relative text-fg-subtle" aria-hidden="true">
          <CaretDown size={13} weight="bold" />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={listId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
            className="overflow-hidden"
          >
            <div className="relative ml-[21px] grid gap-0.5 pb-1 pl-4 pt-0.5">
              {/* tree trunk */}
              <span aria-hidden="true" className="absolute bottom-[21px] left-0 top-0 w-px bg-border-strong" />
              {cats.map((c) => {
                const active = isActive(c.href);
                return (
                  <Link
                    key={c.href}
                    href={c.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex h-10 items-center gap-2.5 rounded-xl px-3 text-[13.5px] transition-colors",
                      active ? "font-medium text-fg" : "text-fg-muted hover:text-fg",
                    )}
                  >
                    {/* elbow from the trunk */}
                    <span aria-hidden="true" className="absolute -left-4 top-0 h-1/2 w-3 rounded-bl-[8px] border-b border-l border-border-strong" />
                    {active && <ActivePill id={pillId} />}
                    <span className="relative opacity-80" aria-hidden="true">{c.icon}</span>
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

/** Collapsed rail: the Explore icon opens a flyout with the categories. */
function ExploreRail({ unread, pillId }: { unread: number; pillId: string }) {
  const { cats, isActive, inExplore } = useNav(unread);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Explore categories"
        aria-expanded={open}
        aria-haspopup="menu"
        className={cn(
          "relative flex h-11 w-full items-center justify-center rounded-xl transition-colors",
          inExplore ? "text-fg" : "text-fg-muted hover:text-fg",
        )}
      >
        {inExplore && <ActivePill id={pillId} />}
        <SquaresFour size={20} className="relative" aria-hidden="true" />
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
              role="menu"
              aria-label="Opportunity categories"
              className="grid w-52 gap-0.5 rounded-2xl bg-surface p-1.5 shadow-[0_24px_60px_-20px_oklch(0.2_0.02_260/0.35)] ring-1 ring-border"
            >
              {cats.map((c) => {
                const active = isActive(c.href);
                return (
                  <Link
                    key={c.href}
                    href={c.href}
                    role="menuitem"
                    aria-current={active ? "page" : undefined}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "relative flex h-9 items-center gap-2.5 rounded-xl px-3 text-[13.5px] transition-colors",
                      active ? "bg-surface-2 font-medium text-fg ring-1 ring-border" : "text-fg-muted hover:text-fg",
                    )}
                  >
                    <span className="opacity-80" aria-hidden="true">{c.icon}</span>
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

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account menu for ${user.name}`}
        className={cn(
          "flex w-full items-center rounded-2xl ring-1 ring-border transition-colors hover:bg-surface-2",
          collapsed ? "justify-center p-1.5" : "gap-3 p-2 pr-3",
        )}
      >
        <UserAvatar seed={user.userId} name={user.name} avatarUrl={user.avatarUrl} preset={user.avatarPreset} size={collapsed ? 40 : 42} className="rounded-xl" />
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1 text-left leading-tight">
              <span className="block truncate text-[15px] font-medium text-fg">{user.name}</span>
              <span className="mt-0.5 block text-[11px] uppercase tracking-[0.1em] text-fg-subtle">{user.plan} plan</span>
            </span>
            <motion.span animate={{ rotate: open ? 180 : 0 }} transition={SPRING} className="text-fg-subtle" aria-hidden="true">
              <CaretDown size={14} weight="bold" />
            </motion.span>
          </>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <>
            <button type="button" aria-label="Close account menu" className="fixed inset-0 z-40 cursor-default" onClick={() => setOpen(false)} />
            <motion.div
              role="menu"
              aria-label="Account actions"
              initial={{ opacity: 0, y: 6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className={cn(
                "absolute z-50 grid w-52 gap-0.5 rounded-2xl bg-surface p-1.5 shadow-[0_24px_60px_-20px_oklch(0.2_0.02_260/0.35)] ring-1 ring-border",
                collapsed ? "bottom-0 left-full ml-3" : "bottom-full left-0 mb-2",
              )}
            >
              <Link
                href="/dashboard/profile"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onNavigate?.();
                }}
                className="flex h-10 items-center gap-2.5 rounded-xl px-3 text-sm text-fg-muted hover:bg-surface-2 hover:text-fg"
              >
                <UserCircle size={18} aria-hidden="true" /> Profile
              </Link>
              <form action="/auth/signout" method="post">
                <button
                  type="submit"
                  role="menuitem"
                  className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-sm text-fg-muted hover:bg-surface-2 hover:text-fg"
                >
                  <SignOut size={18} aria-hidden="true" /> Sign out
                </button>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Focuses the single visible dashboard search input (header search on For You, or page filter search on category pages). */
function focusHeaderSearch() {
  const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[data-dashboard-search="true"]'));
  const visible = inputs.find((el) => el.offsetParent !== null) ?? inputs[0];
  visible?.focus();
  visible?.select();
}

// ---------------------------------------------------------------------------
// Desktop panel
// ---------------------------------------------------------------------------
export function Sidebar({ unread: initialUnread, ...user }: { unread: number } & UserProps) {
  const unread = useSyncedUnread(initialUnread);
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
      aria-label="Sidebar navigation"
      className="sticky top-0 z-40 hidden h-dvh shrink-0 p-3 lg:block"
    >
      <div className="relative flex h-full flex-col rounded-[26px] bg-surface text-fg shadow-[var(--shadow)] ring-1 ring-border">
        {/* Collapse handle on the edge */}
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          className="absolute -right-3 top-[38px] z-10 grid size-7 place-items-center rounded-full bg-surface-2 text-fg-muted ring-1 ring-border-strong transition-colors hover:text-fg"
        >
          {collapsed ? <CaretRight size={11} weight="bold" /> : <CaretLeft size={11} weight="bold" />}
        </button>

        {/* Logo */}
        <Link
          href="/dashboard"
          aria-label={`${SITE.name} home`}
          className={cn("flex h-[76px] shrink-0 items-center gap-2.5", collapsed ? "justify-center" : "px-6")}
        >
          <LogoMark className="size-8 rounded-[0.6rem] ring-1 ring-border" />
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
            aria-label="Focus search (Ctrl+K)"
            title={collapsed ? "Search" : undefined}
            className={cn(
              "flex h-12 w-full items-center rounded-2xl text-fg-muted ring-1 ring-border transition-colors hover:text-fg",
              collapsed ? "justify-center" : "gap-3 pl-4 pr-2",
            )}
          >
            <MagnifyingGlass size={19} aria-hidden="true" />
            {!collapsed && (
              <>
                <span className="flex-1 text-left text-[15px]">Search</span>
                <kbd className="grid h-7 min-w-7 place-items-center rounded-lg bg-surface-2 px-1.5 font-sans text-xs ring-1 ring-border">{mac ? "⌘" : "Ctrl"}</kbd>
                <kbd className="grid size-7 place-items-center rounded-lg bg-surface-2 font-sans text-xs ring-1 ring-border">K</kbd>
              </>
            )}
          </button>
        </div>

        {/* Links */}
        <nav
          aria-label="Dashboard navigation"
          className={cn(
            "mt-6 min-h-0 flex-1",
            collapsed ? "overflow-visible px-3" : "overflow-y-auto px-4",
          )}
        >
          <SectionLabel collapsed={collapsed}>Main</SectionLabel>
          <MainLinks unread={unread} collapsed={collapsed} pillId="nav-active" />
          <div className="my-5 h-px bg-border" />
          <SectionLabel collapsed={collapsed}>{collapsed ? "More" : "Explore"}</SectionLabel>
          {collapsed ? <ExploreRail unread={unread} pillId="nav-active" /> : <ExploreTree unread={unread} pillId="nav-active" />}
        </nav>

        {/* Profile */}
        <div className={cn("shrink-0 pb-4 pt-3", collapsed ? "px-3" : "px-4")}>
          <ProfileCard user={user} collapsed={collapsed} />
        </div>
      </div>
    </motion.aside>
  );
}

// ---------------------------------------------------------------------------
// Phone / tablet drawer (accessible dialog + focus trap + scroll lock + Escape)
// ---------------------------------------------------------------------------
export function MobileNav({ unread: initialUnread, ...user }: { unread: number } & UserProps) {
  const unread = useSyncedUnread(initialUnread);
  const [open, setOpen] = useState(false);
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);

  useDialog({
    open,
    onClose: close,
    containerRef: drawerRef,
    initialFocusRef: closeBtnRef,
    returnFocusRef: triggerRef,
    lockScroll: true,
    trapFocus: true,
    restoreFocus: true,
  });

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open navigation menu"
        aria-expanded={open}
        aria-controls="mobile-dashboard-nav"
        className="grid size-10 shrink-0 place-items-center rounded-xl bg-bg-subtle text-fg-muted ring-1 ring-border transition-colors hover:text-fg lg:hidden"
      >
        <List size={18} />
      </button>
      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && (
              <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Dashboard navigation">
                <motion.div
                  className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={close}
                />
                <motion.div
                  ref={drawerRef}
                  id="mobile-dashboard-nav"
                  tabIndex={-1}
                  initial={{ x: "-105%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "-105%" }}
                  transition={{ type: "spring", stiffness: 280, damping: 32 }}
                  className="absolute inset-y-2 left-2 flex w-[min(19.5rem,88vw)] flex-col rounded-[26px] bg-surface text-fg shadow-[0_24px_60px_-20px_oklch(0.2_0.02_260/0.35)] ring-1 ring-border outline-none"
                >
                  <div className="flex h-[68px] shrink-0 items-center justify-between px-5">
                    <Link href="/dashboard" onClick={close} className="flex items-center gap-2.5">
                      <LogoMark className="size-8 rounded-[0.6rem] ring-1 ring-border" />
                      <span className="text-[17px] font-semibold tracking-tight">{SITE.name}</span>
                    </Link>
                    <button
                      ref={closeBtnRef}
                      type="button"
                      onClick={close}
                      aria-label="Close navigation menu"
                      className="grid size-10 place-items-center rounded-xl text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
                    >
                      <X size={18} />
                    </button>
                  </div>
                  <nav aria-label="Dashboard navigation" className="mt-2 min-h-0 flex-1 overflow-y-auto px-4">
                    <SectionLabel collapsed={false}>Main</SectionLabel>
                    <MainLinks unread={unread} collapsed={false} onNavigate={close} pillId="nav-active-mobile" />
                    <div className="my-5 h-px bg-border" />
                    <SectionLabel collapsed={false}>Explore</SectionLabel>
                    <ExploreTree unread={unread} onNavigate={close} pillId="nav-active-mobile" />
                  </nav>
                  <div className="shrink-0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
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
