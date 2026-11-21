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
          <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-bg/80 px-4 backdrop-blur-xl sm:px-6">
            <MobileNav unread={unread} userId={profile.id} name={name} avatarUrl={profile.avatar_url} avatarPreset={profile.avatar_preset} plan={profile.plan} />
            <SearchBox />
            <div className="ml-auto flex items-center gap-2">
              <ChatbotHeaderButton />
              <ThemeToggle />
              <NotificationBell initialUnread={unread} />
              <Link
                href="/dashboard/profile"
                aria-label="Profile"
                title={name}
                className="rounded-full transition-shadow hover:ring-2 hover:ring-border-strong"
              >
                <UserAvatar seed={profile.id} name={name} avatarUrl={profile.avatar_url} preset={profile.avatar_preset} size={36} />
              </Link>
            </div>
          </header>
          <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-6 md:py-10">{children}</main>
        </div>
      </div>
    </ChatbotProvider>
  );
}
