"use client";

import { Checks } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import type { Notification } from "@/lib/types";
import { cn, timeAgo } from "@/lib/utils";

type Item = Notification & { url?: string | null };

export function NotificationList({ initial }: { initial: Item[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const unread = items.filter((i) => !i.read_at).length;

  const mark = async (ids: string[] | "all") => {
    const now = new Date().toISOString();
    setItems((cur) => cur.map((n) => (ids === "all" || ids.includes(n.id) ? { ...n, read_at: n.read_at ?? now } : n)));
    const q = createClient().from("notifications").update({ read_at: now }).is("read_at", null);
    await (ids === "all" ? q : q.in("id", ids));
    router.refresh();
  };

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-fg-muted">{unread ? `${unread} unread` : "All caught up"}</p>
        {unread > 0 && (
          <Button size="sm" variant="outline" onClick={() => mark("all")}>
            <Checks size={14} /> Mark all read
          </Button>
        )}
      </div>
      <ul className="divide-y divide-border overflow-hidden rounded-[1.5rem] border border-border bg-surface">
        {items.map((n, i) => (
          <motion.li
            key={n.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 160, damping: 22, delay: Math.min(i, 15) * 0.025 }}
          >
            <a
              href={n.url ?? "#"}
              target={n.url ? "_blank" : undefined}
              rel="noopener noreferrer"
              onClick={() => !n.read_at && mark([n.id])}
              className="flex items-start gap-4 px-5 py-4 transition-colors hover:bg-surface-2"
            >
              <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read_at ? "bg-border" : "bg-accent")} />
              <span className="min-w-0 flex-1">
                <span className={cn("block text-sm", n.read_at ? "text-fg-muted" : "font-medium")}>{n.title}</span>
                {n.body && <span className="mt-0.5 block text-xs text-fg-subtle">{n.body}</span>}
              </span>
              <span className="shrink-0 font-mono text-[11px] text-fg-subtle">{timeAgo(n.created_at)}</span>
            </a>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
