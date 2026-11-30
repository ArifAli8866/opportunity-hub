import { CATEGORY_META } from "@/lib/categories";
import { extractTags } from "@/lib/skills";
import { canonicalizeSkill, matchesSkillInText, tokenizeKeywords } from "../skills-graph";
import type { DomainLayerScore, NormalizedOpportunityContext, NormalizedUser } from "../types";

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

const COURSE_META_TAGS = new Set([
  "beginner friendly",
  "pakistan",
  "punjab",
  "lahore",
  "karachi",
  "islamabad",
  "topi",
  "university",
  "online",
  "remote",
  "free",
  "worldwide",
  "global",
]);

/**
 * LAYER 3 — DOMAIN, ROLE & CAREER GOAL ALIGNMENT
 * Evaluates category preference (45%), domain overlap (35%), and career goal/role intent fit (20%).
 * For courses, aligns domains against missing skills (`gapSkills`/`gapDomains`) and learning interests
 * rather than rewarding already-mastered skills.
 */
export function scoreDomainLayer(
  user: NormalizedUser,
  ctx: NormalizedOpportunityContext,
  maxWeight: number,
): DomainLayerScore {
  const { opp, structured } = ctx;
  const cls = structured.classification;

  // 1. Category preference & audience fit
  const categoryMatched = user.preferredCategories.has(opp.category);
  const catAudience = CATEGORY_META[opp.category].audience;
  const categoryRatio = categoryMatched ? 1.0 : catAudience === "both" || catAudience === user.userType ? 0.5 : 0.15;

  // 2. Domain overlap
  const oppDomains = [
    ...new Set(
      [
        ...cls.domains,
        ...(opp.category === "courses" ? opp.tags : []),
        ...extractTags(opp.title, structured.summary, ...(opp.category === "courses" ? structured.highlights : [])),
      ]
        .map(canonicalizeSkill)
        .filter((d) => Boolean(d) && (opp.category !== "courses" || !COURSE_META_TAGS.has(d))),
    ),
  ];

  let matchedDomains: string[];
  let domainRatio: number;

  if (opp.category === "courses") {
    const courseTargets = new Set<string>([...user.gapSkills, ...user.gapDomains, ...user.learningInterests]);
    if (courseTargets.size > 0) {
      const courseText = [opp.title, structured.summary, ...structured.highlights].filter(Boolean).join(" \n ");
      const hitSet = new Set<string>();
      for (const d of oppDomains) {
        if (courseTargets.has(d)) hitSet.add(d);
      }
      for (const gap of user.gapSkills) {
        if (matchesSkillInText(courseText, gap)) hitSet.add(gap);
      }
      matchedDomains = [...hitSet];
      if (matchedDomains.length > 0) {
        domainRatio = matchedDomains.length >= 2 ? 1.0 : 0.85;
      } else if (oppDomains.some((d) => user.domains.has(d))) {
        // Already-known domain with zero missing-skill / learning-interest hit: keep low so gap courses win.
        domainRatio = 0.25;
      } else {
        domainRatio = oppDomains.length === 0 ? 0.15 : 0.0;
      }
    } else {
      matchedDomains = oppDomains.filter((d) => user.domains.has(d) || user.expandedSkills.has(d));
      domainRatio =
        oppDomains.length === 0 ? 0.35 : clamp01(matchedDomains.length / Math.max(1, Math.min(2, oppDomains.length)));
    }
  } else {
    matchedDomains = oppDomains.filter((d) => user.domains.has(d) || user.expandedSkills.has(d));
    domainRatio =
      oppDomains.length === 0 ? 0.25 : clamp01(matchedDomains.length / Math.max(1, Math.min(2, oppDomains.length)));
  }

  // 3. Goals & employment intent alignment
  const oppTokens = new Set(
    tokenizeKeywords([opp.title, structured.summary, structured.deliverables_or_tasks.join(" ")].join(" ")),
  );
  let goalHits = 0;
  for (const gt of user.goalTokens) {
    if (oppTokens.has(gt)) goalHits++;
  }
  const goalOverlap = user.goalTokens.size > 0 ? clamp01(goalHits / 3) : 0.35;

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
  const intentRatio = clamp01(goalOverlap * 0.65 + intentBonus * 0.35);

  const ratio =
    opp.category === "courses"
      ? clamp01(domainRatio * 0.65 + goalOverlap * 0.2 + categoryRatio * 0.15)
      : clamp01(domainRatio * 0.55 + intentRatio * 0.3 + categoryRatio * 0.15);

  let note: string | null = null;
  if (matchedDomains.length > 0 && categoryMatched) {
    note = `${CATEGORY_META[opp.category].label} in ${matchedDomains.slice(0, 2).join(" & ")}`;
  } else if (matchedDomains.length > 0) {
    note = `Aligns with your interest in ${matchedDomains.slice(0, 2).join(", ")}`;
  } else if (categoryMatched && opp.category !== "courses") {
    note = `You follow ${CATEGORY_META[opp.category].label.toLowerCase()}`;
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
