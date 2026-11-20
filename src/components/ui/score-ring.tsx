import { cn } from "@/lib/utils";

export function ScoreRing({ score, size = 44, className }: { score: number; size?: number; className?: string }) {
  const r = (size - 6) / 2;
  const c = 2 * Math.PI * r;
  const tone = score >= 70 ? "stroke-accent" : score >= 50 ? "stroke-warn" : "stroke-fg-subtle";
  return (
    <div className={cn("relative grid shrink-0 place-items-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={3} className="fill-none stroke-border" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={3}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - score / 100)}
          className={cn("fill-none transition-[stroke-dashoffset] duration-700 ease-out-expo", tone)}
        />
      </svg>
      <span className="absolute font-mono text-[11px] font-semibold tabular-nums" aria-label={`${score}% match`}>
        {score}
      </span>
    </div>
  );
}
