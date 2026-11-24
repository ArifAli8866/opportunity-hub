import { Quotes } from "@phosphor-icons/react/dist/ssr";
import { Logo } from "@/components/logo";
import { SmartHeader } from "@/components/smart-header";
import { ThemeToggle } from "@/components/theme-toggle";
import { Reveal } from "@/components/landing/reveal";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col">
        <SmartHeader className="flex h-16 items-center justify-between border-b border-border bg-bg/95 px-4 backdrop-blur-xl sm:px-10">
          <Logo />
          <ThemeToggle />
        </SmartHeader>
        <div className="flex flex-1 items-center justify-center px-4 py-12 sm:px-10">
          <Reveal className="w-full max-w-sm">
            <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
            <p className="mt-2 text-sm text-fg-muted">{subtitle}</p>
            <div className="mt-8">{children}</div>
          </Reveal>
        </div>
      </div>
      <aside className="relative hidden overflow-hidden border-l border-border bg-bg-subtle lg:block">
        <div className="absolute inset-0 dot-grid opacity-60 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
        <div className="absolute -bottom-32 -right-24 size-[28rem] rounded-full bg-accent/15 blur-3xl" />
        <div className="relative flex h-full flex-col justify-end p-14">
          <div className="max-w-md rounded-[2rem] border border-border bg-surface/80 p-8 shadow-soft backdrop-blur">
            <Quotes size={26} weight="fill" className="text-accent" />
            <p className="mt-4 text-lg leading-relaxed tracking-tight">
              I used to keep eleven tabs open every Sunday. Now I check one feed, and it found me the Mitacs research
              internship I ended up getting.
            </p>
            <div className="mt-6 flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-full bg-fg font-mono text-xs text-bg">HM</span>
              <div>
                <p className="text-sm font-medium">Hamza Mirza</p>
                <p className="text-xs text-fg-subtle">BS Computer Science, NUST</p>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
