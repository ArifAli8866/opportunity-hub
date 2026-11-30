import { canonicalizeCountry } from "../skills-graph";
import type { LayerScore, NormalizedOpportunityContext, NormalizedUser } from "../types";

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

const GLOBAL_LOC_RE = /\b(worldwide|anywhere|global|online|virtual|international|multiple)\b/i;

/**
 * LAYER 5 — GEOGRAPHY, WORK MODE & ACCESSIBILITY
 * Evaluates city/country regional access (55%) and work mode + visa sponsorship fit (45%).
 */
export function scoreGeographyLayer(
  user: NormalizedUser,
  ctx: NormalizedOpportunityContext,
  maxWeight: number,
): LayerScore {
  const { opp, structured } = ctx;
  const elig = structured.eligibility;
  const mode = structured.classification.work_mode;
  const locLow = (opp.location ?? "").toLowerCase();

  const cityHit = !!user.city && (locLow.includes(user.city) || elig.must_reside_in.some((p) => p.toLowerCase().includes(user.city!)));
  const countryHit =
    !!user.country &&
    (locLow.includes(user.country) ||
      elig.eligible_countries.some((c) => canonicalizeCountry(c) === user.country) ||
      (user.country === "pakistan" && elig.open_to_pakistan === "yes"));
  const isRemoteOrOnline = opp.is_remote || mode === "remote" || mode === "online" || /\b(remote|online|virtual)\b/i.test(locLow);
  const isGlobal =
    GLOBAL_LOC_RE.test(locLow) ||
    elig.eligible_countries.some((c) => canonicalizeCountry(c) === "worldwide");

  // Online global courses: break ties in favor of free self-paced programmes.
  if (opp.category === "courses" && isRemoteOrOnline && (isGlobal || !locLow || locLow === "online")) {
    const ratio = opp.is_free === true ? 1.0 : opp.is_free === false ? 0.78 : 0.9;
    const note = opp.is_free === true ? "Free · Online" : opp.is_free === false ? "Online course" : "Open online";
    return {
      earned: round1(ratio * maxWeight),
      max: maxWeight,
      ratio: round1(ratio * 100) / 100,
      note,
    };
  }

  // 1. Location & country access (55%)
  let accessRatio = 0.45;
  let note: string | null = null;

  if (cityHit) {
    accessRatio = 1.0;
    note = opp.location ? `Located in ${opp.location}` : `Near ${user.city}`;
  } else if (countryHit) {
    accessRatio = 0.88;
    note = user.country ? `Open in ${user.country}` : "Eligible in your country";
  } else if (isGlobal) {
    accessRatio = 0.78;
    note = "Open worldwide";
  } else if (elig.visa_sponsorship === "yes") {
    accessRatio = 0.72;
    note = "Visa sponsorship available";
  } else if (isRemoteOrOnline) {
    accessRatio = 0.72;
  } else if (locLow && user.country) {
    // Explicit foreign onsite location with no visa sponsorship
    accessRatio = 0.18;
  }

  // 2. Work mode & visa alignment (45%)
  let modeRatio = 0.55;
  if (isRemoteOrOnline) {
    modeRatio = user.openToRemote ? 1.0 : 0.45;
    if (!note && user.openToRemote) note = mode === "online" ? "Online event / program" : "Remote friendly";
  } else if (cityHit) {
    modeRatio = 1.0;
  } else if (countryHit) {
    modeRatio = 0.72;
  } else if (elig.visa_sponsorship === "yes") {
    modeRatio = 0.75;
  } else if (mode === "onsite" || mode === "hybrid") {
    modeRatio = 0.15;
  }

  if (elig.visa_sponsorship === "yes" && !cityHit) {
    modeRatio = clamp01(modeRatio + 0.15);
    if (note && !note.toLowerCase().includes("visa")) note = `${note} · Visa sponsored`;
  } else if (countryHit && isRemoteOrOnline && user.openToRemote && note && !note.toLowerCase().includes("remote")) {
    note = `${note} · Remote`;
  }

  const ratio = clamp01(accessRatio * 0.55 + modeRatio * 0.45);

  return {
    earned: round1(ratio * maxWeight),
    max: maxWeight,
    ratio: round1(ratio * 100) / 100,
    note,
  };
}
