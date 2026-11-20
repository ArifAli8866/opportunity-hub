import { cn } from "@/lib/utils";

type Tone = "neutral" | "accent" | "warn" | "danger" | "outline";

const tones: Record<Tone, string> = {
  neutral: "bg-surface-2 text-fg-muted",
  accent: "bg-accent-soft text-accent-ink",
  warn: "bg-warn/15 text-[color-mix(in_oklch,var(--warn),var(--fg)_35%)]",
  danger: "bg-danger/12 text-danger",
  outline: "border border-border text-fg-muted",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-medium leading-5",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
