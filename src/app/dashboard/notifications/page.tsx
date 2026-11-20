import type { Metadata } from "next";
import { EmptyState } from "@/components/dashboard/empty-state";
import { NotificationList } from "@/components/dashboard/notification-list";
import { requireProfile } from "@/lib/session";
import type { Notification } from "@/lib/types";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const { supabase, profile } = await requireProfile();
  const { data } = await supabase
    .from("notifications")
    .select("*, opportunity:opportunities(url)")
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(100);

  const items = (data ?? []).map((n) => ({
    ...(n as Notification),
    url: (n.opportunity as { url: string } | null)?.url ?? null,
  }));

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Notifications</h1>
        <p className="mt-1 text-sm text-fg-muted">
          New listings that score 70 or higher for you. Email alerts are coming soon.
        </p>
      </header>
      {items.length ? (
        <NotificationList initial={items} />
      ) : (
        <EmptyState title="No notifications yet" body="When a new listing strongly matches your profile, it will show up here." />
      )}
    </div>
  );
}
