import type { Metadata } from "next";
import { ProfileEditor } from "@/components/dashboard/profile-editor";
import { UserAvatar } from "@/components/user-avatar";
import { requireProfile } from "@/lib/session";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const { profile } = await requireProfile();
  return (
    <div className="mx-auto grid max-w-3xl grid-cols-1 gap-8">
      <header className="flex items-center gap-4">
        <UserAvatar
          seed={profile.id}
          name={profile.full_name ?? profile.email}
          avatarUrl={profile.avatar_url}
          preset={profile.avatar_preset}
          size={52}
        />
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{profile.full_name || "Profile"}</h1>
          <p className="mt-1 truncate text-sm text-fg-muted">
            {profile.email} · <span className="capitalize">{profile.plan}</span> plan
          </p>
        </div>
      </header>
      <ProfileEditor profile={profile} />
    </div>
  );
}
