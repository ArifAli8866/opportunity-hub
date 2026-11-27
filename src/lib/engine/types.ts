import type { StructuredOpportunityDescription } from "@/lib/opportunity-schema";
import type { Category, Profile } from "@/lib/types";

export type MatchableOpportunity = {
  id: string;
  category: Category;
  title: string;
  organization?: string | null;
  description?: string | null;
  tags: string[];
  location: string | null;
  is_remote: boolean;
  is_free?: boolean;
  reward?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  deadline: string | null;
  posted_at: string | null;
};

export type MatchProfile = Pick<
  Profile,
  "skills" | "interests" | "preferred_categories" | "user_type" | "location" | "country" | "open_to_remote"
> &
  Partial<Pick<Profile, "headline" | "current_level" | "education" | "goals" | "experience" | "resume_summary" | "ai_profile">>;

export type SeniorityTier = "beginner" | "entry" | "intern" | "mid" | "senior" | "lead";

export type EducationLevel =
  | "none"
  | "high_school"
  | "undergraduate"
  | "bachelors"
  | "masters"
  | "phd"
  | "any"
  | "unknown";

export const EDUCATION_RANK: Record<EducationLevel, number> = {
  none: 0,
  high_school: 1,
  undergraduate: 2,
  bachelors: 3,
  masters: 4,
  phd: 5,
  any: -1,
  unknown: -1,
};

export type NormalizedUser = {
  userType: "student" | "professional";
  isCurrentlyEnrolled: boolean;
  experienceYears: number;
  internshipCount: number;
  seniority: SeniorityTier;
  educationLevel: EducationLevel;
  educationRank: number;
  educationFields: Set<string>;
  hasTechEducation: boolean;
  country: string | null;
  city: string | null;
  placeTokens: string[];
  openToRemote: boolean;
  knownLanguages: Set<string>;
  exactSkills: Set<string>;
  expandedSkills: Set<string>;
  domains: Set<string>;
  goalTokens: Set<string>;
  gapSkills: Set<string>;
  preferredCategories: Set<Category>;
};

export type EligibilityRuleId =
  | "active_window"
  | "country_access"
  | "residency_work_auth"
  | "required_language"
  | "enrollment_audience"
  | "education_floor"
  | "experience_floor";

export type EligibilityVerdict = "pass" | "warn" | "block";

export type EligibilityCheck = {
  rule: EligibilityRuleId;
  label: string;
  verdict: EligibilityVerdict;
  detail: string;
};

export type EligibilityStatus = "eligible" | "conditional" | "ineligible";

export type EligibilityReport = {
  status: EligibilityStatus;
  scoreCap: number;
  softPenalty: number;
  blockers: EligibilityCheck[];
  warnings: EligibilityCheck[];
  passed: EligibilityCheck[];
};

export type LayerScore = {
  earned: number;
  max: number;
  ratio: number;
  note: string | null;
};

export type SkillsLayerScore = LayerScore & {
  matchedRequired: string[];
  missingRequired: string[];
  matchedPreferred: string[];
  matchedGaps: string[];
  requiredCoverage: number | null;
};

export type DomainLayerScore = LayerScore & {
  matchedDomains: string[];
  categoryMatched: boolean;
};

export type MatchTier = "strong" | "good" | "stretch" | "ineligible";

export type MatchEvaluation = {
  score: number;
  rawScore: number;
  tier: MatchTier;
  eligibility: EligibilityReport;
  layers: {
    skills: SkillsLayerScore;
    domain: DomainLayerScore;
    experience: LayerScore;
    geography: LayerScore;
    value: LayerScore;
  };
  reasons: string[];
};

export type CategoryWeights = {
  skills: number;
  domain: number;
  experience: number;
  geography: number;
  value: number;
};

/** Category-aware weight matrix. Every row sums strictly to 100. */
export const CATEGORY_WEIGHTS: Record<Category, CategoryWeights> = {
  jobs: { skills: 40, domain: 15, experience: 20, geography: 15, value: 10 },
  internships: { skills: 35, domain: 15, experience: 20, geography: 15, value: 15 },
  scholarships: { skills: 15, domain: 25, experience: 25, geography: 15, value: 20 },
  research: { skills: 25, domain: 25, experience: 25, geography: 15, value: 10 },
  hackathons: { skills: 30, domain: 25, experience: 10, geography: 15, value: 20 },
  competitions: { skills: 35, domain: 25, experience: 10, geography: 10, value: 20 },
  courses: { skills: 35, domain: 25, experience: 15, geography: 10, value: 15 },
  events: { skills: 15, domain: 30, experience: 10, geography: 30, value: 15 },
};

export type NormalizedOpportunityContext = {
  opp: MatchableOpportunity;
  structured: StructuredOpportunityDescription;
  nowMs: number;
};
