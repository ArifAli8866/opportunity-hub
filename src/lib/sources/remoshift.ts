import type { OpportunityInput } from "../types";
import { composeDescription, decodeEntities, factDetails } from "../details";
import { inferOpenToPakistanFromLocation } from "../opportunity-trust";
import { extractTags } from "../skills";
import { isNonTechRole, isTechRole } from "../tech";
import { getJSON } from "./http";
import type { SourceFetchOutput } from "./pool";
import { pastBudget, safeHttpUrl, safeIso, type FetchJson } from "./util";

type RemoShiftJob = {
  id?: string;
  title?: string;
  company?: string;
  location?: string | null;
  salary?: string | null;
  source?: string | null;
  posted_at?: string | null;
  work_anywhere?: boolean;
  apply_url?: string | null;
  detail_url?: string;
};

type RemoShiftResponse = {
  meta?: {
    total?: number;
    page?: number;
    per?: number;
    refreshed_hourly?: boolean;
    attribution?: string;
  };
  jobs?: RemoShiftJob[];
};

const DEFAULT_SOURCE_BUDGET_MS = 120_000;
const MAX_PAGES = 55; // RemoShift typically has ~52 pages for q=internship

const TECH_INTERN_RE =
  /\b(software|developer|engineer|engineering|data scientist|data engineer|data analyst|machine learning|ai|ml|full[- ]?stack|frontend|front-end|backend|back-end|mobile|ios|android|flutter|cloud|devops|sre|cyber ?security|qa|tester|test automation|product design|ui\/ux|ux\/ui|python|java|c\+\+|golang|rust|react|node|mern)\b/i;

/**
 * Strict filter for tech and engineering internships only.
 * Immediately discards non-tech roles (Sales, Marketing, HR, Recruiting, Business Development, Finance, Legal).
 */
export function isTechInternship(title: string): boolean {
  if (isNonTechRole(title)) {
    // Only keep if it has an explicit engineering/coding title (e.g. "Software Engineer, Marketing Tech")
    return /\b(software|developer|data scientist|ai engineer|machine learning)\b/i.test(title);
  }
  if (isTechRole(title)) return true;
  return TECH_INTERN_RE.test(title);
}

export function parsePageCursor(cursor?: string | null): number {
  const m = cursor?.match(/^page:(\d+)$/);
  const n = m ? Number(m[1]) : 1;
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

/**
 * RemoShift open data API (https://remoshift.com/api/v1/jobs.open).
 * Aggregates live remote jobs from 23 sources including ATS feeds (Ashby, Greenhouse, Workday, etc.).
 * Permitted by robots.txt and open data API terms. Attributed with canonical detail link.
 */
export async function fetchRemoshiftWithCheckpoint(
  opts: {
    fetchJSON?: FetchJson;
    maxPages?: number;
    cursor?: string | null;
    budgetMs?: number;
    paceMs?: number;
  } = {},
): Promise<SourceFetchOutput> {
  const fetchJSON: FetchJson = opts.fetchJSON ?? ((url) => getJSON(url, undefined, 20_000, 1_000));
  const maxPages = opts.maxPages ?? MAX_PAGES;
  const budgetMs = opts.budgetMs ?? DEFAULT_SOURCE_BUDGET_MS;
  const paceMs = opts.paceMs ?? 1_000;
  const startPage = parsePageCursor(opts.cursor);
  const startedAt = Date.now();

  const out = new Map<string, OpportunityInput>();

  for (let page = startPage; page <= maxPages; page++) {
    if (pastBudget(startedAt, budgetMs)) {
      return { items: [...out.values()], nextCursor: `page:${page}`, partial: true };
    }

    const url = `https://remoshift.com/api/v1/jobs.open?q=internship&per=25&page=${page}`;
    let data: RemoShiftResponse;
    try {
      data = (await fetchJSON(url)) as RemoShiftResponse;
    } catch (e) {
      if (page === startPage) throw e;
      console.warn(`remoshift: page ${page} failed; keeping ${out.size} internships from earlier pages`);
      return { items: [...out.values()], nextCursor: `page:${page}`, partial: true };
    }

    const jobs = Array.isArray(data?.jobs) ? data.jobs : [];
    if (jobs.length === 0) {
      break;
    }

    for (const j of jobs) {
      if (!j || !j.title) continue;
      const title = decodeEntities(j.title).trim();
      if (!title || !isTechInternship(title)) continue;

      const jobUrl = safeHttpUrl(j.apply_url) ?? safeHttpUrl(j.detail_url);
      if (!jobUrl) continue;

      const org = decodeEntities(j.company ?? "").trim() || "Technology Company";
      const rawLocation = decodeEntities(j.location ?? "").trim();
      const location = rawLocation || (j.work_anywhere ? "Remote (Worldwide)" : "Remote");
      const openToPakistan = j.work_anywhere ? "yes" : inferOpenToPakistanFromLocation(location);

      const points: string[] = [
        "Remote Internship",
        j.work_anywhere ? "Open worldwide" : (location ? `Location: ${location}` : "Remote"),
        j.salary ? `Salary: ${j.salary}` : null,
        j.source ? `Via ${j.source}` : null,
      ].filter((x): x is string => !!x);

      const details = factDetails(points, {
        employment: "Internship",
        seniority: "Entry level",
        salary: j.salary ?? undefined,
      });

      const description = composeDescription([
        {
          heading: "Overview",
          body: [
            `Remote tech internship at ${org}.`,
            j.work_anywhere ? "Open to applicants worldwide (work from anywhere)." : `Location constraint: ${location}.`,
            j.source ? `Originally posted on ${j.source}.` : null,
            j.salary ? `Compensation: ${j.salary}.` : null,
            "Apply directly on the employer posting via the link.",
          ].filter((x): x is string => !!x),
        },
        {
          heading: "Eligibility & Details",
          body: [
            "Target audience: Students and early-career software/tech applicants.",
            j.work_anywhere ? "Work from anywhere worldwide." : `Eligibility region: ${location}.`,
            "Format: Remote internship.",
          ],
        },
      ]);

      const externalId = String(j.id ?? jobUrl);
      out.set(externalId, {
        source: "remoshift",
        external_id: externalId,
        category: "internships",
        title,
        organization: org,
        description,
        url: jobUrl,
        logo_url: null,
        location,
        is_remote: true,
        is_free: true,
        cost_kind: "free_to_apply",
        open_to_pakistan: openToPakistan,
        deadline_state: "rolling",
        reward: j.salary ?? null,
        tags: extractTags(title, location, j.source ?? ""),
        details,
        starts_at: null,
        deadline: null,
        posted_at: safeIso(j.posted_at),
      } satisfies OpportunityInput);
    }

    const total = data?.meta?.total ?? 0;
    if (page * 25 >= total) {
      break;
    }

    if (page < maxPages) {
      if (pastBudget(startedAt, budgetMs)) {
        return { items: [...out.values()], nextCursor: `page:${page + 1}`, partial: true };
      }
      if (paceMs > 0) {
        await new Promise((r) => setTimeout(r, paceMs));
      }
    }
  }

  return { items: [...out.values()], nextCursor: null, partial: false };
}

export async function fetchRemoshift(
  opts: { fetchJSON?: FetchJson; maxPages?: number; cursor?: string | null; budgetMs?: number; paceMs?: number } = {},
): Promise<OpportunityInput[]> {
  const res = await fetchRemoshiftWithCheckpoint(opts);
  return res.items;
}
