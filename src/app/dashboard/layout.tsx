import { MobileNav, Sidebar } from "@/components/dashboard/sidebar";
import { NotificationBell } from "@/components/dashboard/notification-bell";
import { SearchBox } from "@/components/dashboard/search-box";
import { ThemeToggle } from "@/components/theme-toggle";
import { requireProfile } from "@/lib/session";
import { initials } from "@/lib/utils";
import Link from "next/link";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const { supabase, profile } = await requireProfile();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", profile.id)
    .is("read_at", null);
  const unread = count ?? 0;
  const name = profile.full_name ?? profile.email ?? "You";

  return (
    <div className="flex min-h-dvh">
      <Sidebar unread={unread} name={name} plan={profile.plan} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-bg/80 px-4 backdrop-blur-xl sm:px-6">
          <MobileNav unread={unread} name={name} plan={profile.plan} />
          <SearchBox />
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <NotificationBell initialUnread={unread} />
            <Link href="/dashboard/profile" aria-label="Profile" className="grid size-9 place-items-center overflow-hidden rounded-full bg-fg font-mono text-[11px] font-semibold text-bg">
              {profile.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.avatar_url} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                initials(name)
              )}
            </Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-6 md:py-10">{children}</main>
      </div>
    </div>
  );
}
