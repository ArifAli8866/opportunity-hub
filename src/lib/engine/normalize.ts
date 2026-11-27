import {
  buildFallbackStructuredDescription,
  parseStructuredDescription,
  type StructuredOpportunityDescription,
} from "@/lib/opportunity-schema";
import { extractTags } from "@/lib/skills";
import { canonicalizeCountry, canonicalizeSkill, expandSkillSet, tokenizeKeywords } from "./skills-graph";
import {
  EDUCATION_RANK,
  type EducationLevel,
  type MatchProfile,
  type MatchableOpportunity,
  type NormalizedUser,
  type SeniorityTier,
} from "./types";

const KNOWN_LANGUAGE_NAMES = [
  "english",
  "urdu",
  "german",
  "french",
  "spanish",
  "arabic",
  "chinese",
  "mandarin",
  "japanese",
  "korean",
  "dutch",
  "italian",
  "portuguese",
  "turkish",
  "russian",
  "hindi",
  "persian",
  "punjabi",
];

const EDUCATION_FIELD_PATTERNS: Array<[RegExp, string]> = [
  [/computer\s+science|bscs|mscs|\bcs\b/i, "computer science"],
  [/software\s+engineering|\bbsse\b|\bse\b/i, "software engineering"],
  [/artificial\s+intelligence|\bbsai\b|\bai\b/i, "artificial intelligence"],
  [/data\s+science|\bbsds\b/i, "data science"],
  [/information\s+technology|\bbsit\b/i, "information technology"],
  [/cyber\s*security|information\s+security/i, "cybersecurity"],
  [/electrical\s+engineering|\bbee\b|\beee\b/i, "electrical engineering"],
  [/computer\s+engineering|\bce\b/i, "computer engineering"],
  [/mechanical\s+engineering/i, "mechanical engineering"],
  [/robotics|mechatronics/i, "robotics"],
  [/mathematics|math|statistics/i, "mathematics"],
  [/physics/i, "physics"],
  [/business|mba|bba|finance|economics|management/i, "business"],
  [/design|hci|human[\s-]computer/i, "design"],
  [/bioinformatics|biotech|biomedical|biology/i, "biology"],
  [/engineering|stem/i, "engineering"],
];

function parseEducation(profile: MatchProfile): {
  level: EducationLevel;
  rank: number;
  fields: Set<string>;
  enrolledFromText: boolean;
} {
  const combined = [profile.education, profile.current_level, profile.headline, profile.ai_profile?.education]
    .filter(Boolean)
    .join(" · ");
  const low = combined.toLowerCase();

  const fields = new Set<string>();
  for (const [re, field] of EDUCATION_FIELD_PATTERNS) {
    if (re.test(combined)) fields.add(field);
  }

  const enrolledFromText =
    /\b(student|undergrad|undergraduate|semester|freshman|sophomore|junior year|senior year|final year|\d(st|nd|rd|th)\s+year|pursuing|enrolled|candidate|currently studying)\b/i.test(
      low,
    );

  let level: EducationLevel = "unknown";
  if (/\b(ph\.?d|doctorate|doctoral)\b/i.test(low)) {
    level = /\b(candidate|student|pursuing)\b/i.test(low) ? "masters" : "phd";
  } else if (/\b(m\.?s\.?c?|master'?s?|mba|mphil|m\.?eng|graduate student|postgrad)\b/i.test(low)) {
    level = /\b(student|pursuing|candidate|enrolled|\d(st|nd)\s+year)\b/i.test(low) ? "bachelors" : "masters";
  } else if (
    /\b(undergrad|undergraduate|semester|freshman|sophomore|final year|\d(st|nd|rd|th)\s+year)\b/i.test(low) ||
    (profile.user_type === "student" && /\b(bs|bsc|bscs|bsse|bsai|bsds|bsit|b\.?tech|b\.?eng|bachelor)\b/i.test(low))
  ) {
    level = "undergraduate";
  } else if (/\b(b\.?s\.?c?s?|b\.?tech|b\.?eng|bachelor'?s?|be\b|bba\b|bsse|bsai|bsds|bsit)\b/i.test(low)) {
    level = "bachelors";
  } else if (/\b(high\s*school|a[\s-]?levels?|o[\s-]?levels?|f\.?sc|ics|intermediate|matric)\b/i.test(low)) {
    level = "high_school";
  } else if (profile.user_type === "student") {
    level = "undergraduate";
  }

  return { level, rank: EDUCATION_RANK[level], fields, enrolledFromText };
}

function parsePeriodMonths(period?: string): number {
  if (!period) return 0;
  const nowYear = new Date().getFullYear();
  const years = [...period.matchAll(/\b(19\d{2}|20\d{2})\b/g)].map((m) => Number(m[1]));
  if (years.length >= 2) {
    const start = years[0]!;
    const end = years[1]!;
    if (end >= start && end - start <= 35) return Math.max(3, (end - start) * 12);
  }
  if (years.length === 1 && /\b(present|current|now|ongoing)\b/i.test(period)) {
    const start = years[0]!;
    if (nowYear >= start && nowYear - start <= 35) return Math.max(4, (nowYear - start) * 12);
  }
  const explicitYrs = period.match(/(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)/i);
  if (explicitYrs) return Math.round(Number(explicitYrs[1]) * 12);
  const explicitMos = period.match(/(\d+)\s*(?:months?|mos?)/i);
  if (explicitMos) return Number(explicitMos[1]);
  return 0;
}

function parseExperience(profile: MatchProfile): {
  years: number;
  internshipCount: number;
  seniority: SeniorityTier;
} {
  const levelText = [profile.current_level, profile.headline, profile.ai_profile?.current_level].filter(Boolean).join(" · ");
  let explicitYears =
    typeof profile.ai_profile?.experience_years === "number" &&
    Number.isFinite(profile.ai_profile.experience_years) &&
    profile.ai_profile.experience_years >= 0 &&
    profile.ai_profile.experience_years <= 40
      ? profile.ai_profile.experience_years
      : -1;
  const m = levelText.match(/(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)(?:\s+of)?(?:\s+exp)?/i);
  if (explicitYears < 0 && m && !/\b(1st|2nd|3rd|4th|\d+(?:st|nd|rd|th)\s+year)\b/i.test(levelText)) {
    const val = Number(m[1]);
    if (Number.isFinite(val) && val >= 0 && val <= 40) explicitYears = val;
  }

  let fullTimeMonths = 0;
  let internshipCount = 0;
  const expItems = profile.experience?.length ? profile.experience : (profile.ai_profile?.experience ?? []);
  for (const item of expItems) {
    const titleLow = `${item.title ?? ""} ${item.summary ?? ""}`.toLowerCase();
    const isIntern = /\b(intern|internship|trainee|apprentice|fellow|volunteer|ambassador|society|club|student)\b/i.test(titleLow);
    const months = parsePeriodMonths(item.period);
    if (isIntern) {
      internshipCount++;
      fullTimeMonths += Math.min(months || 3, 6) * 0.4;
    } else {
      fullTimeMonths += months || 10;
    }
  }

  const fromItems = Math.round((fullTimeMonths / 12) * 10) / 10;
  let years = explicitYears >= 0 ? Math.max(explicitYears, fromItems) : fromItems;
  if (profile.user_type === "student" && explicitYears < 0) {
    years = Math.min(years, 1.5);
  }
  years = Math.max(0, Math.min(30, Math.round(years * 10) / 10));

  let seniority: SeniorityTier;
  if (/\b(lead|principal|staff|head of|director|vp|architect|cto)\b/i.test(levelText) || years >= 7) {
    seniority = "lead";
  } else if (/\b(senior|sr\.?)\b/i.test(levelText) || years >= 4.5) {
    seniority = "senior";
  } else if (/\b(mid[\s-]?level|intermediate|software engineer ii|sde ii)\b/i.test(levelText) || years >= 2) {
    seniority = "mid";
  } else if (profile.user_type === "student") {
    seniority = internshipCount > 0 || years >= 0.5 ? "intern" : "beginner";
  } else {
    seniority = years >= 0.5 ? "entry" : "beginner";
  }

  return { years, internshipCount, seniority };
}

function parseLanguages(profile: MatchProfile, country: string | null): Set<string> {
  const langs = new Set<string>(["english"]);
  if (country === "pakistan") langs.add("urdu");
  if (country === "germany" || country === "austria") langs.add("german");
  if (country === "france") langs.add("french");
  if (country === "spain") langs.add("spanish");

  const blob = [
    ...profile.skills,
    ...profile.interests,
    profile.headline,
    profile.education,
    profile.resume_summary,
    profile.ai_profile?.summary,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  for (const lang of KNOWN_LANGUAGE_NAMES) {
    if (new RegExp(`\\b${lang}\\b`, "i").test(blob)) langs.add(lang);
  }
  return langs;
}

/**
 * LAYER 0 — Pre-computes a clean canonical user representation ONCE before evaluating opportunities.
 */
export function normalizeUser(profile: MatchProfile): NormalizedUser {
  const edu = parseEducation(profile);
  const exp = parseExperience(profile);
  const isCurrentlyEnrolled = profile.user_type === "student" || edu.enrolledFromText;

  // Location & country normalization
  const locationParts = [profile.location, profile.country]
    .filter(Boolean)
    .flatMap((p) => p!.split(/[,/|]/))
    .map((p) => p.trim().toLowerCase())
    .filter((p) => p.length > 1);

  const rawCountry = profile.country?.trim() || (locationParts.length > 1 ? locationParts[locationParts.length - 1] : null);
  const country = canonicalizeCountry(rawCountry) || null;
  const city =
    locationParts.find((part) => {
      const c = canonicalizeCountry(part);
      return c !== country && part.length > 2;
    }) ?? null;

  const placeTokens = [...new Set([...locationParts, ...(country ? [country] : [])])];
  const knownLanguages = parseLanguages(profile, country);

  // Skills & domains
  const rawSkills = [...profile.skills, ...(profile.ai_profile?.skills ?? [])];
  const { exact: exactSkills, expanded: expandedSkills, derivedDomains } = expandSkillSet(rawSkills);

  const domains = new Set<string>(derivedDomains);
  for (const interest of [...profile.interests, ...(profile.ai_profile?.interests ?? [])]) {
    const canon = canonicalizeSkill(interest);
    if (canon) domains.add(canon);
    for (const tag of extractTags(interest)) domains.add(canonicalizeSkill(tag));
  }
  for (const tag of extractTags(profile.headline, profile.goals)) {
    domains.add(canonicalizeSkill(tag));
  }

  // Goal & experience keywords
  const expText = (profile.experience ?? []).map((e) => `${e.title} ${e.summary ?? ""}`).join(" ");
  const goalTokens = new Set<string>(
    tokenizeKeywords([profile.goals, profile.headline, profile.current_level, expText, profile.resume_summary].filter(Boolean).join(" ")),
  );

  // Skill gaps from explicit resume gap analysis (especially useful for Course recommendations!)
  const gapSkills = new Set<string>();
  const rawGaps = profile.ai_profile?.gaps ?? [];
  for (const g of rawGaps) {
    for (const tag of extractTags(g)) {
      const canon = canonicalizeSkill(tag);
      if (canon && !exactSkills.has(canon)) gapSkills.add(canon);
    }
    const canonDirect = canonicalizeSkill(g);
    if (canonDirect && canonDirect.length <= 35 && !exactSkills.has(canonDirect)) {
      gapSkills.add(canonDirect);
    }
  }

  return {
    userType: profile.user_type,
    isCurrentlyEnrolled,
    experienceYears: exp.years,
    internshipCount: exp.internshipCount,
    seniority: exp.seniority,
    educationLevel: edu.level,
    educationRank: edu.rank,
    educationFields: edu.fields,
    country,
    city,
    placeTokens,
    openToRemote: profile.open_to_remote,
    knownLanguages,
    exactSkills,
    expandedSkills,
    domains,
    goalTokens,
    gapSkills,
    preferredCategories: new Set(profile.preferred_categories),
  };
}

/**
 * Parses the opportunity's structured JSON description (fast JSON.parse) with seamless fallback
 * if any legacy plain-text record is ever encountered.
 */
export function getStructuredOpportunity(opp: MatchableOpportunity): StructuredOpportunityDescription {
  const parsed = parseStructuredDescription(opp.description);
  if (parsed) return parsed;
  return buildFallbackStructuredDescription({
    category: opp.category,
    title: opp.title,
    organization: opp.organization ?? null,
    description: opp.description ?? null,
    location: opp.location,
    is_remote: opp.is_remote,
    is_free: opp.is_free ?? true,
    reward: opp.reward ?? null,
    tags: opp.tags ?? [],
  });
}
