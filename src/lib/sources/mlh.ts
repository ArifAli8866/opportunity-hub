import type { OpportunityInput } from "../types";
import { factDetails } from "../details";
import { extractTags } from "../skills";
import { isJunkTitle, pakistanPlace, pakistanTags } from "./pakistan";
import { inertiaPage, politeText } from "./polite";

/*
 * MLH (Major League Hacking) season events: student hackathons hosted by universities
 * (Toronto, Brown, Georgetown, Boston University, ...). robots.txt allows "/" and blocks
 * only account/admin/"/v4/" paths, so we read the public season page once per run and
 * never call /graphql or /v4/.
 *
 * Site rule: the page is an Inertia.js app; its data ships as JSON in
 * <script data-page="app">. We read props.upcomingEvents rather than scraping markup.
 */

type MlhEvent = {
  id: string;
  slug: string;
  name: string;
  status: string; // "pending" | "in_progress" | "completed"
  startsAt: string;
  endsAt: string;
  location: string | null;
  formatType: "physical" | "digital" | "hybrid" | string;
  websiteUrl: string | null;
  url: string | null;
  logoUrl: string | null;
  region: string | null;
  customFields?: { hackathon_focus?: string[] };
  venueAddress?: { city?: string; state?: string; country?: string } | null;
};

/** MLH seasons run Aug–Jul and are named after the year they end in ("2027" = Aug 2026 – Jul 2027). */
export function mlhSeason(now = new Date()): number {
  return now.getUTCMonth() >= 7 ? now.getUTCFullYear() + 1 : now.getUTCFullYear();
}

export async function fetchMlh(): Promise<OpportunityInput[]> {
  const season = mlhSeason();
  const html = await politeText(`https://www.mlh.com/seasons/${season}/events`);
  const page = inertiaPage<{ props?: { upcomingEvents?: MlhEvent[] } }>(html);
  const events = page?.props?.upcomingEvents;
  if (!Array.isArray(events)) throw new Error("MLH page layout changed: props.upcomingEvents not found");

  const out: OpportunityInput[] = [];
  for (const e of events) {
    if (e.status === "completed" || isJunkTitle(e.name)) continue;
    const start = new Date(e.startsAt);
    const end = new Date(e.endsAt);
    // Skip events already under way: you cannot join a hackathon mid-event.
    if (isNaN(+start) || isNaN(+end) || start.getTime() < Date.now()) continue;

    const online = e.formatType === "digital";
    const country = e.venueAddress?.country ?? null;
    const location = online ? "Online" : [e.location?.trim(), country].filter(Boolean).join(", ") || "In person";
    const pk = online ? null : pakistanPlace(location, country === "PK" ? "Pakistan" : null);
    const focus = e.customFields?.hackathon_focus ?? [];
    const link = e.websiteUrl || (e.url ? `https://www.mlh.com${e.url}` : `https://www.mlh.com/events/${e.slug}`);

    out.push({
      source: "mlh",
      external_id: e.id,
      category: "hackathons",
      title: e.name.trim(),
      organization: "Major League Hacking",
      description: `${e.formatType === "hybrid" ? "Hybrid" : online ? "Online" : "In-person"} student hackathon in the MLH ${season} season${focus.length ? ` · Focus: ${focus.join(", ")}` : ""}. Check the event site for eligibility and travel support.`,
      url: link,
      logo_url: e.logoUrl,
      location,
      is_remote: online,
      is_free: true,
      reward: null,
      tags: [
        ...new Set([
          ...extractTags(e.name, focus.join(" ")),
          ...focus.map((f) => f.toLowerCase()),
          "student hackathon",
          "university",
          ...(pk ? pakistanTags(pk) : []),
        ]),
      ],
      details: factDetails(
        [
          `${e.formatType === "hybrid" ? "Hybrid" : online ? "Online" : "In-person"} student hackathon · free`,
          `${Math.max(1, Math.round((end.getTime() - start.getTime()) / 3_600_000))} hours · MLH ${season} season`,
          focus.length ? `Focus: ${focus.slice(0, 3).join(", ")}` : null,
          online ? null : `Venue: ${location}`,
        ],
        { format: e.formatType === "hybrid" ? "Hybrid" : online ? "Online" : "In-person", eligibility: "Students (check the event site)" },
      ),
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      // MLH lists event dates, not registration deadlines; the event start is the last useful date.
      deadline: start.toISOString(),
      posted_at: null,
    });
  }
  return out;
}
