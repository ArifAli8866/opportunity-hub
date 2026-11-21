import { ChatbotHeaderButton, ChatbotProvider } from "@/components/dashboard/chatbot-provider";
import { MobileNav, Sidebar } from "@/components/dashboard/sidebar";
import { NotificationBell } from "@/components/dashboard/notification-bell";
import { SearchBox } from "@/components/dashboard/search-box";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserAvatar } from "@/components/user-avatar";
import { requireProfile } from "@/lib/session";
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
  const firstName = profile.full_name?.trim().split(/\s+/)[0] || "there";

  return (
    <ChatbotProvider firstName={firstName}>
      <div className="flex min-h-dvh">
        <Sidebar unread={unread} userId={profile.id} name={name} avatarUrl={profile.avatar_url} avatarPreset={profile.avatar_preset} plan={profile.plan} />
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Floating top bar: same surface, ring, radius and 12px inset as the sidebar panel. */}
          <header className="sticky top-0 z-30 px-3 pb-3 pt-3 lg:pl-0" style={{ background: "linear-gradient(to bottom, var(--bg) 72%, transparent)" }}>
            <div className="flex h-16 items-center gap-2 rounded-[22px] bg-surface px-2.5 shadow-[var(--shadow)] ring-1 ring-border sm:gap-3 sm:px-3">
              <MobileNav unread={unread} userId={profile.id} name={name} avatarUrl={profile.avatar_url} avatarPreset={profile.avatar_preset} plan={profile.plan} />
              <SearchBox className="h-11 max-w-xl rounded-2xl border-border bg-bg-subtle pl-4 pr-1.5 [&_select]:h-8 [&_select]:rounded-xl" />
              <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
                <ChatbotHeaderButton />
                <ThemeToggle className="size-10 rounded-xl border-0 bg-bg-subtle ring-1 ring-border" />
                <NotificationBell initialUnread={unread} />
                <span aria-hidden="true" className="mx-1 hidden h-7 w-px bg-border sm:block" />
                <Link
                  href="/dashboard/profile"
                  aria-label="Profile"
                  title={name}
                  className="flex items-center gap-2.5 rounded-xl p-0.5 transition-colors hover:bg-bg-subtle sm:pr-2.5"
                >
                  <UserAvatar seed={profile.id} name={name} avatarUrl={profile.avatar_url} preset={profile.avatar_preset} size={40} className="rounded-xl" />
                  <span className="hidden min-w-0 leading-tight xl:block">
                    <span className="block max-w-[140px] truncate text-sm font-medium">{name}</span>
                    <span className="block text-[11px] uppercase tracking-[0.1em] text-fg-subtle">{profile.plan} plan</span>
                  </span>
                </Link>
              </div>
            </div>
          </header>
          {/* Full width between the sidebar and the screen edge, with the same 12px rhythm. */}
          <main className="w-full flex-1 px-3 pb-10 pt-1 lg:pl-0 lg:pr-3">{children}</main>
        </div>
      </div>
    </ChatbotProvider>
  );
}
