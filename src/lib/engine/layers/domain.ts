import { CATEGORY_META } from "@/lib/categories";
import { extractTags } from "@/lib/skills";
import { canonicalizeSkill, tokenizeKeywords } from "../skills-graph";
import type { DomainLayerScore, NormalizedOpportunityContext, NormalizedUser } from "../types";

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

/**
 * LAYER 3 — DOMAIN, ROLE & CAREER GOAL ALIGNMENT
 * Evaluates category preference (45%), domain overlap (35%), and career goal/role intent fit (20%).
 */
export function scoreDomainLayer(
  user: NormalizedUser,
  ctx: NormalizedOpportunityContext,
  maxWeight: number,
): DomainLayerScore {
  const { opp, structured } = ctx;
  const cls = structured.classification;

  // 1. Category preference & audience fit (45%)
  const categoryMatched = user.preferredCategories.has(opp.category);
  const catAudience = CATEGORY_META[opp.category].audience;
  const categoryRatio = categoryMatched ? 1.0 : catAudience === "both" || catAudience === user.userType ? 0.5 : 0.15;

  // 2. Domain overlap (35%)
  const oppDomains = [
    ...new Set([...cls.domains, ...extractTags(opp.title, structured.summary)].map(canonicalizeSkill).filter(Boolean)),
  ];
  const matchedDomains = oppDomains.filter((d) => user.domains.has(d) || user.expandedSkills.has(d));
  const domainRatio =
    oppDomains.length === 0 ? 0.5 : clamp01(matchedDomains.length / Math.max(1, Math.min(2, oppDomains.length)));

  // 3. Goals & employment intent alignment (20%)
  const oppTokens = new Set(
    tokenizeKeywords([opp.title, structured.summary, structured.deliverables_or_tasks.join(" ")].join(" ")),
  );
  let goalHits = 0;
  for (const gt of user.goalTokens) {
    if (oppTokens.has(gt)) goalHits++;
  }
  const goalOverlap = user.goalTokens.size > 0 ? clamp01(goalHits / 3) : 0.45;

  let intentBonus = 0.5;
  if (user.userType === "student") {
    if (["internship", "program", "competition", "event", "course"].includes(cls.employment_type)) intentBonus = 1.0;
    else if (cls.audience === "student" || cls.audience === "all") intentBonus = 0.8;
    else if (cls.employment_type === "full_time") intentBonus = 0.35;
  } else {
    if (["full_time", "contract", "freelance", "event", "course"].includes(cls.employment_type)) intentBonus = 1.0;
    else if (cls.audience === "professional" || cls.audience === "all") intentBonus = 0.8;
    else if (cls.employment_type === "internship") intentBonus = 0.25;
  }
  const intentRatio = clamp01(goalOverlap * 0.55 + intentBonus * 0.45);

  const ratio = clamp01(categoryRatio * 0.45 + domainRatio * 0.35 + intentRatio * 0.2);

  let note: string | null = null;
  if (matchedDomains.length > 0 && categoryMatched) {
    note = `${CATEGORY_META[opp.category].label} in ${matchedDomains.slice(0, 2).join(" & ")}`;
  } else if (categoryMatched) {
    note = `You follow ${CATEGORY_META[opp.category].label.toLowerCase()}`;
  } else if (matchedDomains.length > 0) {
    note = `Aligns with your interest in ${matchedDomains.slice(0, 2).join(", ")}`;
  }

  return {
    earned: round1(ratio * maxWeight),
    max: maxWeight,
    ratio: round1(ratio * 100) / 100,
    note,
    matchedDomains: matchedDomains.slice(0, 6),
    categoryMatched,
  };
}
