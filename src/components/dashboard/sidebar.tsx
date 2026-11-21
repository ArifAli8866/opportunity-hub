"use client";

import { Bell, BookmarkSimple, House, List, SignOut, X } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { CategoryIcon } from "@/components/category-icon";
import { SearchBox } from "@/components/dashboard/search-box";
import { Logo } from "@/components/logo";
import { UserAvatar } from "@/components/user-avatar";
import { CATEGORY_META } from "@/lib/categories";
import { CATEGORIES } from "@/lib/types";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: React.ReactNode; badge?: number };

function NavLinks({ unread, onNavigate }: { unread: number; onNavigate?: () => void }) {
  const path = usePathname();
  const top: NavItem[] = [
    { href: "/dashboard", label: "For you", icon: <House size={18} /> },
    { href: "/dashboard/saved", label: "Saved", icon: <BookmarkSimple size={18} /> },
    { href: "/dashboard/notifications", label: "Notifications", icon: <Bell size={18} />, badge: unread },
  ];
  const cats: NavItem[] = CATEGORIES.map((c) => ({
    href: `/dashboard/${c}`,
    label: CATEGORY_META[c].label,
    icon: <CategoryIcon category={c} className="size-[18px]" />,
  }));

  const item = (i: NavItem) => {
    const active = i.href === "/dashboard" ? path === i.href : path.startsWith(i.href);
    return (
      <Link
        key={i.href}
        href={i.href}
        onClick={onNavigate}
        className={cn(
          "relative flex h-9 items-center gap-3 rounded-xl px-3 text-sm transition-colors",
          active ? "text-fg" : "text-fg-muted hover:text-fg",
        )}
      >
        {active && (
          <motion.span
            layoutId="nav-active"
            className="absolute inset-0 rounded-xl border border-border bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
          />
        )}
        <span className="relative">{i.icon}</span>
        <span className="relative flex-1">{i.label}</span>
        {!!i.badge && (
          <span className="relative rounded-full bg-accent px-1.5 font-mono text-[10px] font-semibold leading-[18px] text-accent-fg">
            {i.badge > 99 ? "99+" : i.badge}
          </span>
        )}
      </Link>
    );
  };

  return (
    <nav className="grid gap-6">
      <div className="grid gap-0.5">{top.map(item)}</div>
      <div>
        <p className="mb-1.5 px-3 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">Explore</p>
        <div className="grid gap-0.5">{cats.map(item)}</div>
      </div>
    </nav>
  );
}

function Footer({
  userId,
  name,
  avatarUrl,
  avatarPreset,
  plan,
  onNavigate,
}: {
  userId: string;
  name: string;
  avatarUrl?: string | null;
  avatarPreset?: string | null;
  plan: string;
  onNavigate?: () => void;
}) {
  return (
    <div className="grid gap-1 border-t border-border pt-4">
      <Link href="/dashboard/profile" onClick={onNavigate} className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm text-fg-muted hover:bg-surface hover:text-fg">
        <UserAvatar seed={userId} name={name} avatarUrl={avatarUrl} preset={avatarPreset} size={24} />
        <span className="flex-1 truncate">{name}</span>
        <span className="rounded-md border border-border px-1.5 text-[10px] font-medium uppercase tracking-wider">{plan}</span>
      </Link>
      <form action="/auth/signout" method="post">
        <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-fg-muted hover:bg-surface hover:text-fg">
          <SignOut size={18} /> Sign out
        </button>
      </form>
    </div>
  );
}

export function Sidebar({
  unread,
  userId,
  name,
  avatarUrl,
  avatarPreset,
  plan,
}: {
  unread: number;
  userId: string;
  name: string;
  avatarUrl?: string | null;
  avatarPreset?: string | null;
  plan: string;
}) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-8 border-r border-border bg-bg-subtle/60 px-3 py-5 lg:flex">
      <Logo href="/dashboard" className="px-3" />
      <div className="flex-1 overflow-y-auto">
        <NavLinks unread={unread} />
      </div>
      <Footer userId={userId} name={name} avatarUrl={avatarUrl} avatarPreset={avatarPreset} plan={plan} />
    </aside>
  );
}

export function MobileNav({
  unread,
  userId,
  name,
  avatarUrl,
  avatarPreset,
  plan,
}: {
  unread: number;
  userId: string;
  name: string;
  avatarUrl?: string | null;
  avatarPreset?: string | null;
  plan: string;
}) {
  const [open, setOpen] = useState(false);
  // The drawer is portalled to <body>: the header uses backdrop-filter, which would
  // otherwise make it the containing block for this fixed overlay and clip it to 64px.
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);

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
      {mounted && createPortal(
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div className="absolute inset-0 bg-fg/20 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 280, damping: 32 }}
              className="absolute inset-y-0 left-0 flex w-[min(18rem,85vw)] flex-col gap-8 border-r border-border bg-bg px-3 py-5 shadow-[0_24px_60px_-20px_oklch(0.2_0.02_260/0.4)]"
            >
              <div className="flex items-center justify-between px-3">
                <Logo href="/dashboard" />
                <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="grid size-8 place-items-center rounded-lg text-fg-muted">
                  <X size={16} />
                </button>
              </div>
              <SearchBox className="mx-1 flex h-11 max-w-none flex-none md:hidden" onSearch={() => setOpen(false)} />
              <div className="-mt-4 flex-1 overflow-y-auto">
                <NavLinks unread={unread} onNavigate={() => setOpen(false)} />
              </div>
              <Footer userId={userId} name={name} avatarUrl={avatarUrl} avatarPreset={avatarPreset} plan={plan} onNavigate={() => setOpen(false)} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>,
      document.body,
      )}
    </>
  );
}

const noopSubscribe = () => () => {};
