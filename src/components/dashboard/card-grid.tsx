import type { CardOpportunity } from "./opportunity-card";
import { OpportunityCard } from "./opportunity-card";

export function CardGrid({
  items,
  saved,
  showCategory,
  cols = "md:grid-cols-2 xl:grid-cols-3 3xl:grid-cols-4",
}: {
  items: CardOpportunity[];
  saved: Record<string, "saved" | "applied">;
  showCategory?: boolean;
  cols?: string;
}) {
  return (
    <div className={`grid grid-cols-1 gap-3 ${cols}`}>
      {items.map((o, i) => (
        <OpportunityCard key={o.id} opp={o} index={i} initialStatus={saved[o.id] ?? null} showCategory={showCategory} />
      ))}
    </div>
  );
}
