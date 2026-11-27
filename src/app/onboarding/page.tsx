import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { OnboardingWizard } from "@/components/onboarding/wizard";
import { SmartHeader } from "@/components/smart-header";
import { ThemeToggle } from "@/components/theme-toggle";
import { getSession } from "@/lib/session";
import { isProfileOnboarded } from "@/lib/types";

export const metadata: Metadata = { title: "Set up your profile" };

export default async function OnboardingPage() {
  const { user, profile } = await getSession();
  if (!user) redirect("/login?next=/onboarding");
  if (isProfileOnboarded(profile)) redirect("/dashboard");

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_70%_55%_at_50%_0%,color-mix(in_oklab,var(--accent)_11%,transparent),transparent_75%)]"
      />
      <SmartHeader className="flex h-16 items-center justify-between border-b border-border bg-surface/95 px-4 backdrop-blur-xl sm:px-8">
        <Logo href={profile?.onboarded ? "/dashboard" : "/onboarding"} />
        <div className="flex items-center gap-3">
          <form action="/auth/signout" method="post">
            <button className="text-sm text-fg-muted hover:text-fg">Sign out</button>
          </form>
          <ThemeToggle />
        </div>
      </SmartHeader>
      <main className="relative flex flex-1 flex-col px-4 pb-20 pt-8 sm:px-6 sm:pb-24 sm:pt-10">
        <div className="my-auto w-full">
          <OnboardingWizard profile={profile} />
        </div>
      </main>
    </div>
  );
}
