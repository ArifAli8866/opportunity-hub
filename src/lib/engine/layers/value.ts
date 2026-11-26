import type { LayerScore, NormalizedOpportunityContext, NormalizedUser } from "../types";

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

/**
 * LAYER 6 — VALUE, FUNDING, QUALITY & URGENCY
 * Evaluates compensation / funding / free-to-apply value (50%) and deadline urgency / freshness (50%).
 */
export function scoreValueLayer(
  user: NormalizedUser,
  ctx: NormalizedOpportunityContext,
  maxWeight: number,
): LayerScore {
  const { opp, structured, nowMs } = ctx;
  const comp = structured.compensation;

  // 1. Funding & Cost Fit (50%)
  let fundingRatio = 0.55;
  let fundingNote: string | null = null;

  switch (comp.funding_type) {
    case "fully_funded":
      fundingRatio = 1.0;
      fundingNote = "Fully funded";
      break;
    case "stipend":
      fundingRatio = 0.92;
      fundingNote = comp.amount_text ? `Stipend: ${comp.amount_text}` : "Paid stipend";
      break;
    case "salary":
      fundingRatio = 0.9;
      fundingNote = comp.amount_text ? `Salary: ${comp.amount_text}` : null;
      break;
    case "prize":
      fundingRatio = 0.88;
      fundingNote = comp.amount_text ? `Prizes: ${comp.amount_text}` : "Cash / prizes";
      break;
    case "free_learning":
      fundingRatio = 0.85;
      fundingNote = "Free to learn";
      break;
    case "partial_funding":
      fundingRatio = 0.72;
      fundingNote = "Partially funded";
      break;
    case "unpaid":
      fundingRatio = ["events", "hackathons", "competitions", "courses"].includes(opp.category) ? 0.65 : 0.35;
      break;
    default:
      if (comp.is_paid === true) fundingRatio = 0.85;
      else if (comp.is_free_to_apply && (opp.is_free ?? true)) fundingRatio = 0.72;
      break;
  }

  if (!comp.is_free_to_apply && opp.is_free === false) {
    fundingRatio = clamp01(fundingRatio - (user.userType === "student" ? 0.25 : 0.12));
  }
  if (comp.perks.length > 0) {
    fundingRatio = clamp01(fundingRatio + 0.08);
  }

  // 2. Timeliness: Deadline urgency + freshness (50%)
  let urgencyRatio = 0.55;
  let urgencyNote: string | null = null;

  if (opp.deadline) {
    const days = (Date.parse(opp.deadline) - nowMs) / 86_400_000;
    if (!Number.isNaN(days) && days > 0) {
      if (days >= 2 && days <= 14) {
        urgencyRatio = 1.0;
        urgencyNote = `Closes in ${Math.ceil(days)} days`;
      } else if (days > 14 && days <= 45) {
        urgencyRatio = 0.82;
        urgencyNote = `Closes in ${Math.ceil(days)} days`;
      } else if (days < 2) {
        urgencyRatio = 0.7;
        urgencyNote = "Closing very soon";
      } else {
        urgencyRatio = 0.58;
      }
    }
  } else if (opp.starts_at) {
    const days = (Date.parse(opp.starts_at) - nowMs) / 86_400_000;
    if (!Number.isNaN(days) && days > 0 && days <= 21) {
      urgencyRatio = 0.92;
      urgencyNote = `Starts in ${Math.ceil(days)} days`;
    }
  }

  if (opp.posted_at) {
    const ageDays = (nowMs - Date.parse(opp.posted_at)) / 86_400_000;
    if (!Number.isNaN(ageDays) && ageDays >= 0) {
      if (ageDays <= 7) urgencyRatio = clamp01(urgencyRatio + 0.18);
      else if (ageDays <= 14) urgencyRatio = clamp01(urgencyRatio + 0.1);
    }
  }

  const ratio = clamp01(fundingRatio * 0.5 + urgencyRatio * 0.5);

  return {
    earned: round1(ratio * maxWeight),
    max: maxWeight,
    ratio: round1(ratio * 100) / 100,
    note: fundingNote ?? urgencyNote,
  };
}
