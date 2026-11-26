import { extractTags } from "@/lib/skills";
import { canonicalizeSkill, scoreSkillMatch, tokenizeKeywords } from "../skills-graph";
import type { NormalizedOpportunityContext, NormalizedUser, SkillsLayerScore } from "../types";

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

/**
 * LAYER 2 — SKILLS & TECHNICAL DEPTH
 * Evaluates required skills vs preferred skills with canonical alias & parent-domain credit.
 * For courses, switches to gap-closing mode so learning skills in user.gapSkills / interests is rewarded.
 */
export function scoreSkillsLayer(
  user: NormalizedUser,
  ctx: NormalizedOpportunityContext,
  maxWeight: number,
): SkillsLayerScore {
  const { opp, structured } = ctx;
  const reqSkills = structured.requirements.required_skills;
  const prefSkills = structured.requirements.preferred_skills;

  // Special Course Mode: reward courses that close the user's skill gaps or match learning interests.
  if (opp.category === "courses") {
    const taught = [
      ...new Set(
        [
          ...reqSkills,
          ...prefSkills,
          ...structured.classification.domains,
          ...opp.tags,
          ...extractTags(opp.title),
        ]
          .map(canonicalizeSkill)
          .filter(Boolean),
      ),
    ];

    const matchedGaps: string[] = [];
    const matchedPreferred: string[] = [];
    let credit = 0;

    for (const s of taught) {
      if (user.gapSkills.has(s)) {
        matchedGaps.push(s);
        credit += 1.0;
      } else if (user.domains.has(s) || user.goalTokens.has(s)) {
        matchedPreferred.push(s);
        credit += 0.65;
      } else if (scoreSkillMatch(s, user.exactSkills, user.expandedSkills) >= 0.55) {
        matchedPreferred.push(s);
        credit += 0.4;
      }
    }

    const denom = Math.max(2, Math.min(4, taught.length || 3));
    const ratio = taught.length === 0 ? 0.35 : clamp01(credit / denom);
    const note = matchedGaps.length
      ? `Builds target skill${matchedGaps.length > 1 ? "s" : ""}: ${matchedGaps.slice(0, 3).join(", ")}`
      : matchedPreferred.length
        ? `Matches learning topics: ${matchedPreferred.slice(0, 3).join(", ")}`
        : null;

    return {
      earned: round1(ratio * maxWeight),
      max: maxWeight,
      ratio: round1(ratio * 100) / 100,
      note,
      matchedRequired: [],
      missingRequired: [],
      matchedPreferred: matchedPreferred.slice(0, 6),
      matchedGaps: matchedGaps.slice(0, 6),
      requiredCoverage: null,
    };
  }

  // Standard Mode: Required skills (75%) + Preferred/Tags/Deliverables (25%)
  const matchedRequired: string[] = [];
  const missingRequired: string[] = [];
  let reqCreditSum = 0;

  for (const raw of reqSkills) {
    const c = scoreSkillMatch(raw, user.exactSkills, user.expandedSkills);
    reqCreditSum += c;
    if (c >= 0.55) matchedRequired.push(raw);
    else missingRequired.push(raw);
  }

  const requiredCoverage = reqSkills.length > 0 ? clamp01(reqCreditSum / reqSkills.length) : null;

  // Build bonus pool from preferred skills, tags, title & deliverables
  const reqCanonSet = new Set(reqSkills.map(canonicalizeSkill));
  const bonusCandidates = [
    ...new Set(
      [
        ...prefSkills,
        ...opp.tags,
        ...extractTags(opp.title, structured.deliverables_or_tasks.join(" ")),
      ]
        .map((s) => s.trim())
        .filter((s) => s && !reqCanonSet.has(canonicalizeSkill(s))),
    ),
  ];

  const matchedPreferred: string[] = [];
  let prefCreditSum = 0;
  for (const cand of bonusCandidates) {
    const c = scoreSkillMatch(cand, user.exactSkills, user.expandedSkills);
    if (c >= 0.55) {
      matchedPreferred.push(cand);
      prefCreditSum += c;
    }
  }

  // Also check direct title keyword matches for user exact skills not in tags
  const titleTokens = new Set(tokenizeKeywords(opp.title));
  for (const skill of user.exactSkills) {
    if (skill.length >= 3 && titleTokens.has(skill) && !matchedRequired.includes(skill) && !matchedPreferred.includes(skill)) {
      matchedPreferred.push(skill);
      prefCreditSum += 0.85;
    }
  }

  let ratio: number;
  if (reqSkills.length > 0) {
    const reqScore = clamp01((requiredCoverage ?? 0) * 0.8 + Math.min(1, matchedRequired.length / 3) * 0.2);
    const prefDenom = Math.max(1, Math.min(3, bonusCandidates.length || 2));
    const prefScore = bonusCandidates.length > 0 ? clamp01(prefCreditSum / prefDenom) : reqScore;
    ratio = clamp01(reqScore * 0.75 + prefScore * 0.25);
  } else {
    // Listings without explicit required_skills (e.g. events, hackathons, scholarships)
    const poolDenom = Math.max(1, Math.min(3, bonusCandidates.length || 3));
    const bonusRatio = clamp01(prefCreditSum / poolDenom);
    // Neutral baseline 0.35 when a general listing specifies no technical skill requirements
    ratio = bonusCandidates.length === 0 ? 0.45 : clamp01(0.25 + bonusRatio * 0.75);
  }

  let note: string | null = null;
  if (reqSkills.length > 0 && matchedRequired.length > 0) {
    note = `Matches ${matchedRequired.length}/${reqSkills.length} required skills: ${matchedRequired.slice(0, 3).join(", ")}`;
  } else if (matchedPreferred.length > 0) {
    note = `Matches your skills: ${matchedPreferred.slice(0, 4).join(", ")}`;
  } else if (reqSkills.length > 0) {
    note = `Missing required skills: ${missingRequired.slice(0, 3).join(", ")}`;
  }

  return {
    earned: round1(ratio * maxWeight),
    max: maxWeight,
    ratio: round1(ratio * 100) / 100,
    note,
    matchedRequired: matchedRequired.slice(0, 10),
    missingRequired: missingRequired.slice(0, 8),
    matchedPreferred: matchedPreferred.slice(0, 8),
    matchedGaps: [],
    requiredCoverage: requiredCoverage !== null ? round1(requiredCoverage * 100) / 100 : null,
  };
}
