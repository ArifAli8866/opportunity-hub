import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { OnboardingWizard } from "@/components/onboarding/wizard";
import { SmartHeader } from "@/components/smart-header";
import { ThemeToggle } from "@/components/theme-toggle";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Set up your profile" };

export default async function OnboardingPage() {
  const { user, profile } = await getSession();
  if (!user) redirect("/login?next=/onboarding");

  return (
    <div className="flex min-h-dvh flex-col">
      <SmartHeader className="flex h-16 items-center justify-between border-b border-border bg-surface/95 px-4 backdrop-blur-xl sm:px-8">
        <Logo />
        <div className="flex items-center gap-3">
          <form action="/auth/signout" method="post">
            <button className="text-sm text-fg-muted hover:text-fg">Sign out</button>
          </form>
          <ThemeToggle />
        </div>
      </SmartHeader>
      <main className="flex flex-1 justify-center px-4 pb-20 pt-6 sm:pt-10">
        <OnboardingWizard profile={profile} />
      </main>
    </div>
  );
}
