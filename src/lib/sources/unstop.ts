import type { Category, OpportunityInput } from "../types";
import { factDetails, sectionBullets } from "../details";
import { isTechTopic } from "../tech";
import { extractTags } from "../skills";
import { stripHtml } from "../utils";
import { isJunkTitle, pakistanPlace, pakistanTags } from "./pakistan";
import { politeJSON } from "./polite";

/*
 * Unstop public search API. robots.txt explicitly allows "/api/public/*" (and blocks the
 * rest of /api/). Almost every listing is India-only, so the filter is strict:
 *   - physically in Pakistan (country on the listing), or
 *   - online AND one sentence of the listing states eligibility in geographic terms
 *     ("Who can join: students worldwide", "open to anyone from any country"), AND nothing
 *     restricts it to India ("across India", "Indian students", "national hackathon", ...)
 * "Open to all" alone is not enough: on Unstop it usually means all years or all streams
 * ("open to all college students across 1st year, 2nd year"), not all countries. Sentences
 * that only describe participants ("founders worldwide") do not count either.
 * Anything else is dropped: "verified or not shown".
 */

type UnstopItem = {
  id: number;
  title: string;
  seo_url: string;
  type: string;
  subtype: string;
  region: "online" | "offline" | "hybrid" | string;
  end_date: string | null;
  details: string | null;
  isPaid: boolean;
  organisation?: { name?: string } | null;
  required_skills?: Array<{ skill?: string; skill_name?: string }> | null;
  prizes?: Array<{ cash?: number; currencyCode?: string; rank?: string }> | null;
  regnRequirements?: { start_regn_dt?: string; end_regn_dt?: string; min_team_size?: number; max_team_size?: number } | null;
  address_with_country_logo?: { city?: string; state?: string; address?: string; country?: { name?: string } | null } | null;
};
type Page = { data: { data: UnstopItem[]; total: number; last_page: number } };

const API = "https://unstop.com/api/public/opportunity/search-result";

/** Geographic reach words... */
const GEO = /\b(worldwide|world-wide|any country|all countries|any nationality|all nationalities|from anywhere|around the world|all over the world|internationally|globally|international (participants|students|applicants)|pakistan)\b/i;
/** ...that only count inside a sentence about who may take part. */
const ELIGIBILITY = /\b(eligib\w*|who can (join|participate|apply|register|enter)|open to|open worldwide|open globally|open internationally|anyone|participants (must|can|may)|students (from|in|of)|can (join|participate|apply|register))\b/i;
const INDIA_ONLY =
  /\b(across india|pan[- ]india|all over india|indian (students|citizens|nationals|colleges|institut\w*|universit\w*|residents)|india only|only (for )?india|students (from|in|of) india|residents of india|national (level )?(hackathon|competition|challenge)|aicte|state level)\b/i;
const NOT_A_CODING_CONTEST = /\b(quiz|no[- ]coding|case study|essay|debate|business plan)\b/i;
const CODING = /\b(coding|programming|hackathon|algorithm|dsa|cp|competitive programming|ctf|capture the flag|developer|software|machine learning|ai)\b/i;

function skillsOf(i: UnstopItem): string[] {
  return (i.required_skills ?? []).map((s) => (s.skill ?? s.skill_name ?? "").toLowerCase()).filter(Boolean);
}

function eligiblePlace(i: UnstopItem): string | null | false {
  const a = i.address_with_country_logo;
  const country = a?.country?.name ?? null;
  if (country && /pakistan/i.test(country)) return pakistanPlace(a?.city, a?.address, "Pakistan") ?? "Pakistan";
  if (i.region !== "online") return false; // physical/hybrid events outside Pakistan
  const text = `${i.title} ${stripHtml(i.details, 20_000)}`;
  if (INDIA_ONLY.test(text) || /\bindia\b/i.test(i.title)) return false;
  return statesWorldwideEligibility(i.details ?? "") ? null : false; // null = online, open to all
}

/**
 * True when one sentence says who may take part in geographic terms. List items, paragraphs
 * and line breaks are split before stripping HTML (otherwise a bullet list becomes one huge
 * "sentence"), and the eligibility cue must sit close to the geographic word.
 */
export function statesWorldwideEligibility(html: string): boolean {
  const blocks = html
    .replace(/<\/(p|li|h[1-6]|div|tr|td)>|<br\s*\/?>/gi, "\n")
    .split("\n")
    .map((b) => stripHtml(b, 2_000))
    .filter(Boolean);
  for (const [n, block] of blocks.entries()) {
    // A short preceding block is usually a label for this one ("Who Can Join:" / "Students worldwide").
    const label = n > 0 && blocks[n - 1]!.length < 80 ? `${blocks[n - 1]} ` : "";
    for (const sentence of block.split(/(?<=[.!?])\s+/)) {
      const ctx = `${label}${sentence}`;
      for (const m of ctx.matchAll(new RegExp(GEO.source, "gi"))) {
        const at = m.index ?? 0;
        if (ELIGIBILITY.test(ctx.slice(Math.max(0, at - 100), at + m[0].length + 60))) return true;
      }
    }
  }
  return false;
}

function prizeText(i: UnstopItem): string | null {
  const cash = (i.prizes ?? []).reduce((sum, p) => sum + (p.cash ?? 0), 0);
  const cur = i.prizes?.find((p) => p.currencyCode)?.currencyCode ?? "";
  return cash > 0 ? `${cur} ${cash.toLocaleString("en-US")} in prizes`.trim() : null;
}

async function pull(
  kind: "hackathons" | "competitions",
  maxPages: number,
  category: Category,
  seen: Set<string>,
): Promise<OpportunityInput[]> {
  const out: OpportunityInput[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const res = await politeJSON<Page>(`${API}?opportunity=${kind}&page=${page}&per_page=15&oppstatus=open`);
    for (const i of res.data.data) {
      // The competitions feed repeats many hackathons; keep each listing once.
      if (seen.has(String(i.id)) || isJunkTitle(i.title)) continue;
      const skills = skillsOf(i);
      if (NOT_A_CODING_CONTEST.test(i.title) || /\/quiz\//.test(i.seo_url)) continue;
      if (kind === "competitions" && i.subtype !== "online_coding_challenge" && !CODING.test(`${i.title} ${skills.join(" ")}`)) continue;
      // Wayfind lists tech opportunities only: Unstop also calls business-case and design
      // contests "hackathons"; keep those whose title or skills are about tech.
      if (kind === "hackathons" && !isTechTopic(i.title, skills.join(" "))) continue;

      const place = eligiblePlace(i);
      if (place === false) continue;
      const deadline = i.regnRequirements?.end_regn_dt ?? i.end_date;
      if (!deadline || new Date(deadline).getTime() < Date.now()) continue;

      const team = i.regnRequirements;
      const teamText =
        team?.min_team_size && team.max_team_size
          ? team.min_team_size === team.max_team_size
            ? `${team.min_team_size} per team`
            : `teams of ${team.min_team_size}–${team.max_team_size}`
          : null;
      const org = i.organisation?.name?.trim() || "Unstop";
      // The listing's own eligibility lines ("Who can participate"), when it has that section.
      const eligibility = sectionBullets(i.details, /eligib|who can (participate|apply|join)|participation criteria/i, 2);

      seen.add(String(i.id));
      out.push({
        source: "unstop",
        external_id: String(i.id),
        category,
        title: i.title.trim(),
        organization: org,
        description: [
          `${place ? "In-person in Pakistan" : "Online, open to participants worldwide"} · hosted on Unstop by ${org}${teamText ? ` · ${teamText}` : ""}${i.isPaid ? " · registration fee" : " · free to register"}.`,
          prizeText(i) ? `Prizes: ${prizeText(i)}.` : "",
          skills.length ? `Skills: ${skills.slice(0, 6).join(", ")}.` : "",
          eligibility.length ? `Eligibility: ${eligibility.join("; ")}.` : "",
          "Confirm eligibility on the official page.",
        ]
          .filter(Boolean)
          .join(" "),
        url: i.seo_url,
        logo_url: null,
        location: place ? `${place === "Pakistan" ? "" : `${place}, `}Pakistan` : "Online",
        is_remote: !place,
        is_free: !i.isPaid,
        reward: prizeText(i),
        tags: [...new Set([...extractTags(i.title, skills.join(" ")), ...skills, ...(place ? pakistanTags(place) : ["open worldwide"])])],
        details: factDetails(
          [
            `${place ? `In-person · ${place === "Pakistan" ? "Pakistan" : `${place}, Pakistan`}` : "Online · open worldwide"}${teamText ? ` · ${teamText}` : ""}`,
            prizeText(i) ?? "Prize not stated",
            i.isPaid ? "Registration fee" : "Free to register",
            skills.length ? `Skills: ${skills.slice(0, 3).join(", ")}` : null,
            eligibility[0] ? `Eligibility: ${eligibility[0]}` : null,
          ],
          { format: place ? "In-person" : "Online", eligibility: eligibility[0] },
        ),
        // The API gives registration open/close, not the event start; never guess one.
        starts_at: null,
        deadline: new Date(deadline).toISOString(),
        posted_at: null,
      });
    }
    if (page >= res.data.last_page) break;
  }
  return out;
}

export async function fetchUnstop(): Promise<OpportunityInput[]> {
  const seen = new Set<string>();
  const hackathons = await pull("hackathons", 15, "hackathons", seen);
  const contests = await pull("competitions", 20, "competitions", seen);
  return [...hackathons, ...contests];
}
