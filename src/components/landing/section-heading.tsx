// Shared landing-section heading, so every section opens the same way:
// a thin glowing connector dropping in from the section above, an eyebrow chip,
// a large centred title and an optional subtitle. One rhythm keeps the page reading
// as a single connected story.

import { Reveal } from "@/components/landing/reveal";
import { cn } from "@/lib/utils";

export function SectionHeading({
  id,
  eyebrow,
  title,
  subtitle,
  className,
  connector = true,
  size = "lg",
}: {
  id?: string;
  eyebrow: string;
  /** Optional: a closing section can show just the connector and eyebrow. */
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  className?: string;
  /** The vertical line linking this section to the one above. */
  connector?: boolean;
  /** "md" for compact strips such as the logo cloud. */
  size?: "lg" | "md";
}) {
  return (
    <div className={cn("mx-auto flex max-w-4xl flex-col items-center text-center", className)}>
      {connector && (
        <span aria-hidden="true" className="mb-3.5 flex flex-col items-center">
          <span className="h-9 w-px bg-gradient-to-b from-transparent via-border-strong to-accent/70" />
          <span className="size-1.5 rounded-full bg-accent shadow-[0_0_0_4px_var(--accent-soft),0_0_18px_var(--accent)]" />
        </span>
      )}
      <Reveal>
        <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium tracking-wide text-fg-muted shadow-[0_1px_2px_oklch(0.2_0.01_260/0.04)]">
          <span className="size-1.5 rounded-full bg-accent" />
          {eyebrow}
        </span>
      </Reveal>
      {title && (
        <Reveal delay={0.06}>
          <h2
            id={id}
            className={cn(
              "mt-3.5 text-balance font-semibold tracking-tighter",
              size === "md" ? "text-2xl leading-[1.15] md:text-4xl" : "text-3xl leading-[1.06] sm:text-4xl md:text-5xl",
            )}
          >
            {title}
          </h2>
        </Reveal>
      )}
      {subtitle && (
        <Reveal delay={0.12}>
          <p className="mx-auto mt-3.5 max-w-2xl text-pretty text-base leading-relaxed text-fg-muted md:text-[17px]">{subtitle}</p>
        </Reveal>
      )}
    </div>
  );
}
