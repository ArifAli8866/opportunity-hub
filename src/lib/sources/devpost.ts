import type { OpportunityInput } from "../types";
import { composeDescription, factDetails } from "../details";
import { extractTags } from "../skills";
import { stripHtml } from "../utils";
import { isJunkTitle, pakistanPlace, pakistanTags } from "./pakistan";
import { politeJSON } from "./polite";

/*
 * Devpost: the public JSON its own listing page uses. robots.txt: "User-agent: * / Disallow:"
 * (everything allowed). Individual *.devpost.com HTML pages are behind Cloudflare bot
 * challenges (cf-mitigated: challenge), which polite.ts never bypasses, so every detail here
 * is extracted cleanly from the public /api/hackathons listing JSON.
 *
 * Two passes:
 *  1. Global listing of upcoming + open hackathons.
 *  2. In-person events searched by Pakistani city. Devpost's search is fuzzy (search=Lahore
 *     returned a hackathon in Arcadia, California), so each result must also pass
 *     pakistanPlace() on its displayed location before it is tagged as a Pakistani event.
 */

type DevpostHackathon = {
  id: number;
  title: string;
  displayed_location: { icon: string; location: string };
  open_state: string;
  thumbnail_url: string;
  url: string;
  submission_period_dates: string;
  themes: { id: number; name: string }[];
  prize_amount: string;
  prizes_counts?: { cash?: number; other?: number } | null;
  registrations_count: number;
  organization_name: string;
  invite_only: boolean;
  eligibility_requirement_invite_only_description?: string | null;
  managed_by_devpost_badge?: boolean;
};
type Page = { hackathons: DevpostHackathon[]; meta: { total_count: number; per_page: number } };

const BASE = "https://devpost.com/api/hackathons?status[]=upcoming&status[]=open";
const PK_SEARCHES = ["Pakistan", "Lahore", "Karachi", "Islamabad", "Rawalpindi", "Peshawar", "Quetta", "Multan", "Faisalabad"];

/**
 * Devpost date strings -> [start, end] (UTC):
 *   "Oct 30 - Dec 04, 2026" · "Nov 21 - 23, 2026" · "Mar 20, 2027" · "Dec 28, 2026 - Jan 05, 2027"
 */
export function parsePeriod(s: string): [Date | null, Date | null] {
  const m = s
    .trim()
    .match(/^([A-Za-z]{3}) (\d{1,2})(?:, (\d{4}))?(?: - (?:([A-Za-z]{3}) )?(\d{1,2}), (\d{4}))?$/);
  if (!m) return [null, null];
  const [, sm, sd, sy, em, ed, ey] = m;
  if (!ed) {
    // Single day: "Mar 20, 2027" (year is required in this form)
    if (!sy) return [null, null];
    const start = new Date(`${sm} ${sd}, ${sy} 00:00:00 UTC`);
    const end = new Date(`${sm} ${sd}, ${sy} 23:59:00 UTC`);
    return isNaN(+start) ? [null, null] : [start, end];
  }
  const end = new Date(`${em ?? sm} ${ed}, ${ey} 23:59:00 UTC`);
  const start = new Date(`${sm} ${sd}, ${sy ?? ey} 00:00:00 UTC`);
  if (!sy && start > end) start.setUTCFullYear(start.getUTCFullYear() - 1);
  return [isNaN(+start) ? null : start, isNaN(+end) ? null : end];
}

function formatPrizeBreakdown(prize: string, counts?: { cash?: number; other?: number } | null): string | null {
  const cashCount = counts?.cash ?? 0;
  const otherCount = counts?.other ?? 0;
  const parts: string[] = [];
  if (cashCount > 0) parts.push(`${cashCount} cash prize${cashCount === 1 ? "" : "s"}`);
  if (otherCount > 0) parts.push(`${otherCount} non-cash prize${otherCount === 1 ? "" : "s"}`);
  if (prize && prize !== "$0") return `${prize} total${parts.length ? ` (${parts.join(", ")})` : ""}`;
  if (parts.length) return `Non-cash / listed awards (${parts.join(", ")})`;
  return null;
}

function audienceClueFromTitle(title: string): string | null {
  if (/\bhigh[- ]school\b/i.test(title)) return "Title indicates high-school focus (verify student eligibility on Devpost)";
  if (/\b(university|college|campus|student)\b/i.test(title)) return "Title indicates student/university focus (verify eligibility on Devpost)";
  if (/\b(women|girls|shehacks|femme)\b/i.test(title)) return "Title indicates women/underrepresented-group focus (verify eligibility on Devpost)";
  return null;
}

function toInput(h: DevpostHackathon, pkPlace: string | null): OpportunityInput {
  const [start, end] = parsePeriod(h.submission_period_dates);
  const themes = h.themes.map((t) => t.name);
  const location = h.displayed_location?.location ?? "Online";
  const prize = stripHtml(h.prize_amount).replace(/\$\s+/, "$");
  const isOnline = /online/i.test(location);
  const beginnerFriendly = themes.some((t) => /beginner/i.test(t));
  const prizeDetail = formatPrizeBreakdown(prize, h.prizes_counts);
  const titleClue = audienceClueFromTitle(h.title);

  const eligibilityLines = [
    isOnline
      ? "Format: Online · Public Devpost hackathon (free to enter)"
      : `Format: In-person at ${location} · Requires physical attendance`,
    beginnerFriendly ? "Skill level: Tagged Beginner Friendly" : null,
    titleClue,
    h.eligibility_requirement_invite_only_description?.trim() || null,
    "Note: Devpost's public listing feed does not expose age minimums, student-only rules, team-size caps, or excluded countries — verify the Official Rules tab on Devpost before joining.",
  ].filter((x): x is string => !!x);

  const detailLines = [
    themes.length ? `Themes & Focus Areas: ${themes.join(", ")}` : null,
    h.submission_period_dates ? `Submission Period: ${h.submission_period_dates} (${h.open_state === "open" ? "Open for submissions" : "Upcoming"})` : null,
    prizeDetail ? `Prizes: ${prizeDetail}` : "Prizes: Not stated on listing",
    h.registrations_count ? `Participation: ${h.registrations_count.toLocaleString()} participants registered` : null,
    h.managed_by_devpost_badge ? "Managed by Devpost (standardized Devpost submission & judging workflow)" : null,
  ].filter((x): x is string => !!x);

  const overviewLine = [
    `${isOnline ? "Online" : `In-person (${location})`} hackathon hosted by ${h.organization_name || "an organiser"} on Devpost.`,
    themes.length ? `Focus areas: ${themes.join(", ")}.` : "",
    "Check the official Devpost page for full problem statements, required tech/APIs, submission deliverables, and judging criteria.",
  ]
    .filter(Boolean)
    .join(" ");

  return {
    source: "devpost",
    external_id: String(h.id),
    category: "hackathons",
    title: h.title.trim(),
    organization: h.organization_name || "Devpost",
    description: composeDescription([
      { heading: "Eligibility", body: eligibilityLines },
      { heading: "Requirements & Details", body: detailLines },
      { heading: "Overview", body: overviewLine },
    ]),
    url: h.url,
    logo_url: h.thumbnail_url?.startsWith("//") ? `https:${h.thumbnail_url}` : h.thumbnail_url,
    location: pkPlace && !/pakistan/i.test(location) ? `${location}, Pakistan` : location,
    is_remote: isOnline,
    is_free: true,
    reward: prize && prize !== "$0" ? `${prize} in prizes` : null,
    tags: [
      ...new Set([
        ...extractTags(themes.join(" "), h.title),
        ...themes.map((t) => t.toLowerCase()),
        ...(pkPlace ? [...pakistanTags(pkPlace), "in-person"] : []),
      ]),
    ],
    starts_at: start?.toISOString() ?? null,
    // The submission period ends at the deadline.
    ends_at: end?.toISOString() ?? null,
    deadline: end?.toISOString() ?? null,
    posted_at: null,
    details: factDetails(
      [
        isOnline ? "Online · free to enter" : `In-person · ${location}`,
        themes.length ? `Themes: ${themes.slice(0, 3).join(", ")}` : null,
        prize && prize !== "$0" ? `${prize} in prizes` : "Prize not stated",
        h.registrations_count ? `${h.registrations_count.toLocaleString()} registered` : null,
      ],
      { format: isOnline ? "Online" : "In-person" },
    ),
  };
}

function keep(h: DevpostHackathon): boolean {
  return !h.invite_only && !isJunkTitle(h.title);
}

export async function fetchDevpost(maxPages = 12): Promise<OpportunityInput[]> {
  const out = new Map<string, OpportunityInput>();

  for (let page = 1; page <= maxPages; page++) {
    const data = await politeJSON<Page>(`${BASE}&page=${page}`);
    for (const h of data.hackathons) {
      if (!keep(h)) continue;
      const loc = h.displayed_location?.location ?? "";
      out.set(String(h.id), toInput(h, /online/i.test(loc) ? null : pakistanPlace(loc)));
    }
    if (page * data.meta.per_page >= data.meta.total_count) break;
  }

  for (const q of PK_SEARCHES) {
    const data = await politeJSON<Page>(`${BASE}&challenge_type[]=in-person&search=${encodeURIComponent(q)}`);
    for (const h of data.hackathons) {
      if (!keep(h)) continue;
      const place = pakistanPlace(h.displayed_location?.location, h.organization_name);
      if (place) out.set(String(h.id), toInput(h, place));
    }
  }

  return [...out.values()];
}
