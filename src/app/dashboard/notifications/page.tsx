import type { Metadata } from "next";
import { EmptyState } from "@/components/dashboard/empty-state";
import { NotificationList } from "@/components/dashboard/notification-list";
import { getAllowedCategories } from "@/lib/categories";
import { requireProfile } from "@/lib/session";
import type { Category, Notification } from "@/lib/types";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const { supabase, profile } = await requireProfile();
  const allowedSet = new Set(getAllowedCategories(profile.preferred_categories));
  const { data } = await supabase
    .from("notifications")
    .select("*, opportunity:opportunities(url, category)")
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false })
    .limit(100);

  const items = (data ?? [])
    .filter((n) => {
      const opp = Array.isArray(n.opportunity) ? n.opportunity[0] : n.opportunity;
      const cat = (opp as { category?: Category } | null)?.category;
      return !cat || allowedSet.has(cat);
    })
    .map((n) => {
      const opp = Array.isArray(n.opportunity) ? n.opportunity[0] : n.opportunity;
      return {
        ...(n as Notification),
        url: (opp as { url?: string } | null)?.url ?? null,
      };
    });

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
