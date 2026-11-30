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

const GENERAL_INTRO_RE =
  /\b(introduction to computer science|intro to computer science|cs50x|programming for beginners|coding for beginners|responsive web design|learn html and css|intro(?:duction)? to programming|computer science 101|coding fundamentals|digital literacy)\b/i;

const BASIC_BEGINNER_TITLE_RE =
  /\b(introduction to|intro to|for beginners|from scratch|getting started|get started|basics of|101|describe\b.+\bconcepts?|what is\b)\b/i;

export type CourseDifficultyInfo = {
  isGeneralIntro: boolean;
  isBasicBeginner: boolean;
  isIntermediateOrHigher: boolean;
  userIsSkilled: boolean;
  userIsExperienced: boolean;
};

/** Classifies whether a course is basic/introductory vs intermediate relative to the user's skill maturity. */
export function classifyCourseDifficulty(
  user: NormalizedUser,
  ctx: NormalizedOpportunityContext,
): CourseDifficultyInfo {
  const { opp, structured } = ctx;
  const clsLevel = structured.classification.experience_level;
  const desc = opp.description ?? "";

  const isGeneralIntro = GENERAL_INTRO_RE.test(opp.title);
  const explicitIntermediate =
    clsLevel === "mid" ||
    clsLevel === "senior" ||
    clsLevel === "lead" ||
    /\bLevel:\s*(?:Intermediate|Advanced)\b/i.test(desc);
  const explicitBeginner =
    clsLevel === "beginner" ||
    opp.tags.includes("beginner friendly") ||
    /\bLevel:\s*Beginner\b/i.test(desc);

  const isIntermediateOrHigher = explicitIntermediate && !isGeneralIntro;
  const isBasicBeginner =
    isGeneralIntro || (!isIntermediateOrHigher && (explicitBeginner || BASIC_BEGINNER_TITLE_RE.test(opp.title)));

  const userIsExperienced =
    user.exactSkills.size >= 8 ||
    user.experienceYears >= 2 ||
    user.seniority === "mid" ||
    user.seniority === "senior" ||
    user.seniority === "lead";
  const userIsSkilled =
    userIsExperienced ||
    user.exactSkills.size >= 4 ||
    user.experienceYears >= 0.5 ||
    user.seniority !== "beginner";

  return {
    isGeneralIntro,
    isBasicBeginner,
    isIntermediateOrHigher,
    userIsSkilled,
    userIsExperienced,
  };
}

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

  const prereqSet = new Set(
    reqSkills.map(canonicalizeSkill).filter((t) => isSkillTag(t) && !matchedGapSet.has(t)),
  );

  // Count redundancy (excluding prerequisites the user is supposed to know before starting the course)
  let knownTaught = 0;
  let novelTaught = 0;
  for (const t of taughtTopics) {
    if (prereqSet.has(t)) continue;
    if (user.exactSkills.has(t)) knownTaught++;
    else novelTaught++;
  }
  const nonPrereqTotal = knownTaught + novelTaught;
  const knownShare = nonPrereqTotal > 0 ? knownTaught / nonPrereqTotal : 0;

  const diff = classifyCourseDifficulty(user, ctx);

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
    if (diff.userIsSkilled) {
      if (diff.isGeneralIntro) {
        // Never score Coding 101 / CS50x high for someone who already codes
        ratio *= 0.35;
      } else if (diff.isBasicBeginner && titleGapHits.length === 0) {
        // Basic beginner course that doesn't even focus on a missing skill in its title
        ratio *= knownShare >= 0.4 ? 0.45 : 0.6;
      } else if (diff.isBasicBeginner && knownTaught >= 2 && knownShare >= 0.45) {
        // Beginner course heavily overlapping skills the user already knows
        ratio *= 0.6;
      } else if (titleGapHits.length === 0 && nonPrereqTotal >= 3 && knownShare >= 0.6) {
        ratio *= 0.72;
      }
    }
  } else if (matchedGapDomains.length > 0) {
    ratio = Math.min(0.66, 0.48 + (matchedGapDomains.length - 1) * 0.09);
    if (matchedNewInterests.length > 0) {
      ratio = Math.min(0.72, ratio + 0.05);
    }
    if (diff.userIsSkilled && diff.isBasicBeginner) {
      // Deprioritize vague conceptual beginner courses (e.g. "Describe cloud concepts") for skilled users
      ratio *= knownShare >= 0.35 ? 0.45 : 0.72;
    }
  } else if (matchedNewInterests.length > 0) {
    ratio =
      user.gapSkills.size === 0
        ? Math.min(0.9, 0.68 + (matchedNewInterests.length - 1) * 0.11)
        : Math.min(0.58, 0.44 + (matchedNewInterests.length - 1) * 0.07);
    if (diff.userIsSkilled && diff.isGeneralIntro) {
      ratio *= 0.35;
    }
  } else {
    const hasProfileSignal = user.gapSkills.size > 0 || user.exactSkills.size > 0 || user.domains.size > 0;
    if (!hasProfileSignal) {
      ratio = 0.45;
    } else if (knownTaught > 0 && novelTaught === 0) {
      ratio = 0.1;
    } else if (knownTaught > 0) {
      ratio = 0.18;
    } else {
      ratio = 0.0;
    }
  }

  // Gentle prerequisite readiness tiebreaker when a course closes a gap or matches an interest
  if (matchedGaps.length > 0 || matchedGapDomains.length > 0 || matchedNewInterests.length > 0) {
    const prereqs = [...prereqSet];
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
  // Strip broad umbrella/metadata labels (e.g. "engineering" from "Software Engineering Intern")
  // so concrete skill coverage reflects real technical requirements.
  const concreteReqSkills = reqSkills.filter((raw) => {
    const canon = canonicalizeSkill(raw);
    return Boolean(canon) && canon !== "engineering" && !NON_SKILL_COURSE_TAGS.has(canon);
  });
  const matchedRequired: string[] = [];
  const missingRequired: string[] = [];
  let reqCreditSum = 0;

  for (const raw of concreteReqSkills) {
    const c = scoreSkillMatch(raw, user.exactSkills, user.expandedSkills);
    reqCreditSum += c;
    if (c >= 0.55) matchedRequired.push(raw);
    else missingRequired.push(raw);
  }

  const requiredCoverage = concreteReqSkills.length > 0 ? clamp01(reqCreditSum / concreteReqSkills.length) : null;

  // Build bonus pool from preferred skills, skill tags, title & deliverables (excluding non-skill metadata tags)
  const reqCanonSet = new Set(concreteReqSkills.map(canonicalizeSkill));
  const bonusCandidates = [
    ...new Set(
      [
        ...prefSkills,
        ...opp.tags,
        ...extractTags(opp.title, structured.deliverables_or_tasks.join(" ")),
      ]
        .map((s) => s.trim())
        .filter((s) => {
          const canon = canonicalizeSkill(s);
          return Boolean(canon) && canon !== "engineering" && !NON_SKILL_COURSE_TAGS.has(canon) && !reqCanonSet.has(canon);
        }),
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
  if (concreteReqSkills.length > 0) {
    const reqScore = clamp01((requiredCoverage ?? 0) * 0.8 + Math.min(1, matchedRequired.length / 3) * 0.2);
    const prefDenom = Math.max(1, Math.min(3, bonusCandidates.length || 2));
    const prefScore = bonusCandidates.length > 0 ? clamp01(prefCreditSum / prefDenom) : reqScore;
    ratio = clamp01(reqScore * 0.75 + prefScore * 0.25);
  } else {
    // Listings without explicit required_skills: no free 0.25 floor when technical tags exist and none match
    const poolDenom = Math.max(1, Math.min(3, bonusCandidates.length || 3));
    const bonusRatio = clamp01(prefCreditSum / poolDenom);
    ratio = bonusCandidates.length === 0 ? 0.35 : bonusRatio;
  }

  let note: string | null = null;
  if (concreteReqSkills.length > 0 && matchedRequired.length > 0) {
    note = `Matches ${matchedRequired.length}/${concreteReqSkills.length} required skills: ${matchedRequired.slice(0, 3).join(", ")}`;
  } else if (matchedPreferred.length > 0) {
    note = `Matches your skills: ${matchedPreferred.slice(0, 4).join(", ")}`;
  } else if (concreteReqSkills.length > 0) {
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
