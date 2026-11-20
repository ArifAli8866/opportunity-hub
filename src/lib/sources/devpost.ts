import type { OpportunityInput } from "../types";
import { extractTags } from "../skills";
import { stripHtml } from "../utils";
import { getJSON } from "./http";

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
  registrations_count: number;
  organization_name: string;
  invite_only: boolean;
};

/** "Oct 30 - Dec 04, 2026" | "Nov 21 - 23, 2026" -> [start, end] */
export function parsePeriod(s: string): [Date | null, Date | null] {
  const m = s.match(/^([A-Za-z]{3}) (\d{1,2})(?:, (\d{4}))? - (?:([A-Za-z]{3}) )?(\d{1,2}), (\d{4})$/);
  if (!m) return [null, null];
  const [, sm, sd, sy, em, ed, ey] = m;
  const end = new Date(`${em ?? sm} ${ed}, ${ey} 23:59:00 UTC`);
  const start = new Date(`${sm} ${sd}, ${sy ?? ey} 00:00:00 UTC`);
  if (start > end) start.setUTCFullYear(start.getUTCFullYear() - 1);
  return [isNaN(+start) ? null : start, isNaN(+end) ? null : end];
}

/** Devpost public hackathon listing (upcoming + open). */
export async function fetchDevpost(maxPages = 12): Promise<OpportunityInput[]> {
  const out: OpportunityInput[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const data = await getJSON<{ hackathons: DevpostHackathon[]; meta: { total_count: number; per_page: number } }>(
      `https://devpost.com/api/hackathons?status[]=upcoming&status[]=open&page=${page}`,
    );
    for (const h of data.hackathons) {
      if (h.invite_only) continue;
      const [start, end] = parsePeriod(h.submission_period_dates);
      const themes = h.themes.map((t) => t.name);
      const location = h.displayed_location?.location ?? "Online";
      const prize = stripHtml(h.prize_amount).replace(/\$\s+/, "$");
      out.push({
        source: "devpost",
        external_id: String(h.id),
        category: "hackathons",
        title: h.title,
        organization: h.organization_name || "Devpost",
        description: `${themes.join(" · ")}${h.registrations_count ? ` — ${h.registrations_count.toLocaleString()} registered` : ""}`,
        url: h.url,
        logo_url: h.thumbnail_url?.startsWith("//") ? `https:${h.thumbnail_url}` : h.thumbnail_url,
        location,
        is_remote: /online/i.test(location),
        is_free: true,
        reward: prize && prize !== "$0" ? `${prize} in prizes` : null,
        tags: [...new Set([...extractTags(themes.join(" "), h.title), ...themes.map((t) => t.toLowerCase())])],
        starts_at: start?.toISOString() ?? null,
        deadline: end?.toISOString() ?? null,
        posted_at: null,
      });
    }
    if (page * data.meta.per_page >= data.meta.total_count) break;
  }
  return out;
}
