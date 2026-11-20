"use client";

import { Bell } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/lib/supabase/client";
import type { Notification } from "@/lib/types";
import { cn, timeAgo } from "@/lib/utils";

export function NotificationBell({ initialUnread }: { initialUnread: number }) {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(initialUnread);
  const [items, setItems] = useState<Notification[] | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", onClick);
    createClient()
      .from("notifications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(8)
      .then(({ data }) => setItems((data as Notification[]) ?? []));
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  const markAll = async () => {
    setUnread(0);
    setItems((cur) => cur?.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })) ?? null);
    await createClient().from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        className="relative grid size-9 place-items-center rounded-full border border-border bg-surface text-fg-muted transition-colors hover:text-fg active:scale-95"
      >
        <Bell size={16} weight={unread ? "fill" : "regular"} />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex size-3">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-50" />
            <span className="relative inline-flex size-3 rounded-full border-2 border-bg bg-accent" />
          </span>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="absolute right-0 z-40 mt-2 w-[min(360px,calc(100vw-2rem))] origin-top-right rounded-2xl border border-border bg-surface shadow-soft"
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <p className="text-sm font-medium">Notifications</p>
              {unread > 0 && (
                <button type="button" onClick={markAll} className="text-xs text-fg-muted hover:text-fg">
                  Mark all read
                </button>
              )}
            </div>
            <div className="max-h-96 overflow-y-auto p-1.5">
              {items === null ? (
                <div className="grid gap-2 p-2.5">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-10" />
                  ))}
                </div>
              ) : items.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-fg-subtle">Nothing yet. We will tell you when something matches.</p>
              ) : (
                items.map((n) => (
                  <Link
                    key={n.id}
                    href="/dashboard/notifications"
                    onClick={() => setOpen(false)}
                    className="flex gap-3 rounded-xl px-2.5 py-2.5 hover:bg-surface-2"
                  >
                    <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-accent")} />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-1 text-[13px] font-medium">{n.title}</span>
                      {n.body && <span className="line-clamp-1 text-xs text-fg-subtle">{n.body}</span>}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-fg-subtle">{timeAgo(n.created_at)}</span>
                  </Link>
                ))
              )}
            </div>
            <Link href="/dashboard/notifications" onClick={() => setOpen(false)} className="block border-t border-border px-4 py-2.5 text-center text-xs font-medium text-fg-muted hover:text-fg">
              View all
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
