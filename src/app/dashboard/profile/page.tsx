import type { Metadata } from "next";
import { ProfileEditor } from "@/components/dashboard/profile-editor";
import { requireProfile } from "@/lib/session";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const { profile } = await requireProfile();
  return (
    <div className="mx-auto grid max-w-3xl gap-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Profile</h1>
        <p className="mt-1 text-sm text-fg-muted">
          {profile.email} · <span className="capitalize">{profile.plan}</span> plan
        </p>
      </header>
      <ProfileEditor profile={profile} />
    </div>
  );
}
