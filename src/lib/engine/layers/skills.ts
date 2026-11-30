import { extractTags } from "@/lib/skills";
import { canonicalizeSkill, matchesSkillInText, scoreSkillMatch, tokenizeKeywords } from "../skills-graph";
import type { NormalizedOpportunityContext, NormalizedUser, SkillsLayerScore } from "../types";

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

const NON_SKILL_COURSE_TAGS = new Set([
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

function extractRawCourseContent(description: string | null | undefined): string {
  if (!description) return "";
  const trimmed = description.trim();
  // Structured JSON descriptions are already unpacked into `structured.summary/highlights/deliverables`.
  if (trimmed.startsWith("{")) return "";
  // Drop the "Eligibility & Audience" section so prerequisite mentions aren't mistaken for taught skills.
  return trimmed.replace(/(?:^|\n)##?\s*Eligibility[^\n]*\n[\s\S]*?(?=\n##?\s|$)/gi, "\n");
}

/**
 * Gap-driven course scoring:
 *   1. Direct matches against the user's missing skills (`user.gapSkills`) in title, taught metadata, or course body.
 *   2. Broader parent domains of missing skills (`user.gapDomains`, e.g. "cloud" when missing "aws").
 *   3. Unlearned learning interests (`user.learningInterests`, primary fallback when no CV gaps exist).
 *   4. Deprioritizes redundant courses that only teach skills the user already knows, while rewarding prerequisite readiness.
 */
function scoreCourseSkillsLayer(
  user: NormalizedUser,
  ctx: NormalizedOpportunityContext,
  maxWeight: number,
): SkillsLayerScore {
  const { opp, structured } = ctx;
  const reqSkills = structured.requirements.required_skills;
  const prefSkills = structured.requirements.preferred_skills;

  const isSkillTag = (t: string) => Boolean(t) && !NON_SKILL_COURSE_TAGS.has(t);
  const skillTags = opp.tags.map(canonicalizeSkill).filter(isSkillTag);
  const domainTags = structured.classification.domains.map(canonicalizeSkill).filter(isSkillTag);
  const prefTags = prefSkills.map(canonicalizeSkill).filter(isSkillTag);

  const titleText = opp.title;
  const primaryText = [
    opp.title,
    ...skillTags,
    ...domainTags,
    ...prefTags,
    structured.summary,
    ...structured.highlights,
    ...structured.deliverables_or_tasks,
  ]
    .filter(Boolean)
    .join(" \n ");
  const rawBodyText = extractRawCourseContent(opp.description);

  const titleCanonTopics = new Set(extractTags(opp.title).map(canonicalizeSkill).filter(isSkillTag));
  const taughtTopics = new Set<string>(
    [
      ...skillTags,
      ...domainTags,
      ...prefTags,
      ...extractTags(opp.title, structured.summary, ...structured.highlights).map(canonicalizeSkill),
    ].filter(isSkillTag),
  );

  // 1. Exact missing skills (`user.gapSkills`) matched against course title -> primary -> body
  const titleGapHits: string[] = [];
  const primaryGapHits: string[] = [];
  const secondaryGapHits: string[] = [];

  for (const gap of user.gapSkills) {
    if (matchesSkillInText(titleText, gap) || titleCanonTopics.has(gap)) {
      titleGapHits.push(gap);
    } else if (taughtTopics.has(gap) || matchesSkillInText(primaryText, gap)) {
      primaryGapHits.push(gap);
    } else if (rawBodyText && matchesSkillInText(rawBodyText, gap)) {
      secondaryGapHits.push(gap);
    }
  }

  const matchedGaps = [...titleGapHits, ...primaryGapHits, ...secondaryGapHits];
  const matchedGapSet = new Set(matchedGaps);

  // 2. Broader parent domains of missing skills (`user.gapDomains`)
  const matchedGapDomains: string[] = [];
  for (const gd of user.gapDomains) {
    if (matchedGapSet.has(gd)) continue;
    if (taughtTopics.has(gd) || matchesSkillInText(primaryText, gd)) {
      matchedGapDomains.push(gd);
    }
  }
  const matchedGapDomainSet = new Set(matchedGapDomains);

  // 3. Unlearned interests (`user.learningInterests`)
  const matchedNewInterests: string[] = [];
  for (const interest of user.learningInterests) {
    if (matchedGapSet.has(interest) || matchedGapDomainSet.has(interest)) continue;
    if (taughtTopics.has(interest) || matchesSkillInText(primaryText, interest)) {
      matchedNewInterests.push(interest);
    }
  }

  // Count redundancy (how much of the taught topic set the user already explicitly knows)
  let knownTaught = 0;
  let novelTaught = 0;
  for (const t of taughtTopics) {
    if (user.exactSkills.has(t)) knownTaught++;
    else novelTaught++;
  }

  const exactGapPoints =
    titleGapHits.length * 1.2 +
    primaryGapHits.length * 0.85 +
    secondaryGapHits.length * 0.55;

  let ratio: number;
  if (exactGapPoints > 0) {
    // Focused single-skill gap courses (e.g. AWS or Docker in title) earn ~0.85;
    // multi-gap courses scale smoothly toward 1.0 without penalizing focused syllabi.
    ratio = clamp01(0.42 + 0.58 * (1 - Math.exp(-exactGapPoints * 1.15)));
    if (matchedGapDomains.length > 0) {
      ratio = clamp01(ratio + Math.min(0.06, matchedGapDomains.length * 0.03));
    }
    if (titleGapHits.length === 0 && taughtTopics.size >= 3 && knownTaught / taughtTopics.size > 0.75) {
      ratio *= 0.85;
    }
  } else if (matchedGapDomains.length > 0) {
    ratio = Math.min(0.66, 0.48 + (matchedGapDomains.length - 1) * 0.09);
    if (matchedNewInterests.length > 0) {
      ratio = Math.min(0.72, ratio + 0.05);
    }
  } else if (matchedNewInterests.length > 0) {
    ratio =
      user.gapSkills.size === 0
        ? Math.min(0.9, 0.68 + (matchedNewInterests.length - 1) * 0.11)
        : Math.min(0.58, 0.44 + (matchedNewInterests.length - 1) * 0.07);
  } else {
    const hasProfileSignal = user.gapSkills.size > 0 || user.exactSkills.size > 0 || user.domains.size > 0;
    if (!hasProfileSignal) {
      ratio = 0.45;
    } else if (knownTaught > 0 && novelTaught === 0) {
      ratio = 0.12;
    } else if (knownTaught > 0) {
      ratio = 0.22;
    } else {
      ratio = 0.0;
    }
  }

  // Gentle prerequisite readiness tiebreaker when a course closes a gap or matches an interest
  if (matchedGaps.length > 0 || matchedGapDomains.length > 0 || matchedNewInterests.length > 0) {
    const prereqs = reqSkills.map(canonicalizeSkill).filter((t) => isSkillTag(t) && !matchedGapSet.has(t));
    if (prereqs.length > 0) {
      const metCount = prereqs.filter((p) => scoreSkillMatch(p, user.exactSkills, user.expandedSkills) >= 0.65).length;
      const metRatio = metCount / prereqs.length;
      if (metRatio >= 0.5) ratio = clamp01(ratio + 0.04);
      else if (metRatio === 0) ratio = clamp01(ratio - 0.04);
    }
  }

  const matchedPreferred = [...matchedGapDomains, ...matchedNewInterests];
  const note =
    matchedGaps.length > 0
      ? `Closes skill gap${matchedGaps.length > 1 ? "s" : ""}: ${matchedGaps.slice(0, 3).join(", ")}`
      : matchedGapDomains.length > 0
        ? `Builds missing ${matchedGapDomains.slice(0, 2).join(" & ")} foundations`
        : matchedNewInterests.length > 0
          ? `Matches learning interest${matchedNewInterests.length > 1 ? "s" : ""}: ${matchedNewInterests.slice(0, 3).join(", ")}`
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

  if (opp.category === "courses") {
    return scoreCourseSkillsLayer(user, ctx, maxWeight);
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
