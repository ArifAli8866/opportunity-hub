"use client";

import { ArrowSquareOut, Checks } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { emitNotificationSync, onNotificationSync } from "@/lib/client-events";
import { createClient } from "@/lib/supabase/client";
import type { Notification } from "@/lib/types";
import { cn, timeAgo } from "@/lib/utils";

type Item = Notification & { url?: string | null };

export function NotificationList({ initial }: { initial: Item[] }) {
  const router = useRouter();
  const [prevInitial, setPrevInitial] = useState(initial);
  const [items, setItems] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  if (prevInitial !== initial) {
    setPrevInitial(initial);
    setItems(initial);
  }

  // Stay synchronized when "Mark all read" or single-item read happens in the header bell.
  useEffect(() => {
    return onNotificationSync((detail) => {
      if (detail.kind === "mark-all") {
        setItems((cur) => cur.map((n) => ({ ...n, read_at: n.read_at ?? detail.readAt })));
      } else if (detail.kind === "mark-ids") {
        setItems((cur) =>
          cur.map((n) => (detail.ids.includes(n.id) ? { ...n, read_at: n.read_at ?? detail.readAt } : n)),
        );
      }
    });
  }, []);

  const unread = items.filter((i) => !i.read_at).length;

  const mark = async (ids: string[] | "all") => {
    const prev = items;
    const now = new Date().toISOString();
    const targetIds = ids === "all" ? items.filter((n) => !n.read_at).map((n) => n.id) : ids;
    if (targetIds.length === 0) return;

    setError(null);
    if (ids === "all") setMarkingAll(true);
    setItems((cur) =>
      cur.map((n) => (ids === "all" || targetIds.includes(n.id) ? { ...n, read_at: n.read_at ?? now } : n)),
    );

    try {
      const q = createClient().from("notifications").update({ read_at: now }).is("read_at", null);
      const { error: dbErr } = await (ids === "all" ? q : q.in("id", targetIds));
      if (dbErr) throw dbErr;

      if (ids === "all") {
        emitNotificationSync({ kind: "mark-all", readAt: now });
      } else {
        emitNotificationSync({ kind: "mark-ids", ids: targetIds, readAt: now });
      }
      router.refresh();
    } catch {
      // Revert optimistic update on failure
      setItems(prev);
      const msg = "Could not update notification status. Please try again.";
      setError(msg);
      toast.error(msg);
    } finally {
      if (ids === "all") setMarkingAll(false);
    }
  };

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p aria-live="polite" className="text-sm text-fg-muted">
          {unread ? `${unread} unread` : "All caught up"}
        </p>
        {unread > 0 && (
          <Button size="sm" variant="outline" className="max-lg:h-10" loading={markingAll} onClick={() => void mark("all")}>
            <Checks size={14} aria-hidden="true" /> Mark all read
          </Button>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger/8 px-3.5 py-2.5 text-[13px] text-danger">
          {error}
        </p>
      )}

      <ul className="divide-y divide-border/80 overflow-hidden rounded-[1.5rem] border border-border/80 bg-surface/90 backdrop-blur-md shadow-2xs">
        {items.map((n, i) => {
          const content = (
            <>
              <span
                aria-hidden="true"
                className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read_at ? "bg-border" : "bg-accent ring-2 ring-accent/25 animate-pulse")}
              />
              <span className="min-w-0 flex-1 text-left">
                <span className={cn("block break-words text-sm", n.read_at ? "text-fg-muted" : "font-medium text-fg")}>
                  {!n.read_at && <span className="sr-only">Unread: </span>}
                  {n.title}
                </span>
                {n.body && <span className="mt-0.5 block break-words text-xs leading-relaxed text-fg-subtle max-lg:text-[13px]">{n.body}</span>}
              </span>
              <span className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] text-fg-subtle max-lg:text-xs">
                {timeAgo(n.created_at)}
                {n.url && <ArrowSquareOut size={12} aria-hidden="true" />}
              </span>
            </>
          );

          return (
            <motion.li
              key={n.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 160, damping: 22, delay: Math.min(i, 15) * 0.025 }}
            >
              {n.url ? (
                <a
                  href={n.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => !n.read_at && void mark([n.id])}
                  className="flex items-start gap-3.5 px-4 py-4 transition-colors hover:bg-surface-2 sm:gap-4 sm:px-5"
                >
                  {content}
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => !n.read_at && void mark([n.id])}
                  className="flex w-full items-start gap-3.5 px-4 py-4 text-left transition-colors hover:bg-surface-2 sm:gap-4 sm:px-5"
                >
                  {content}
                </button>
              )}
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}
