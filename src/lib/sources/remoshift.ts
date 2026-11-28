import type { OpportunityInput } from "../types";
import { composeDescription, decodeEntities, factDetails } from "../details";
import { inferOpenToPakistanFromLocation } from "../opportunity-trust";
import { extractTags } from "../skills";
import { isNonTechRole, isTechRole } from "../tech";
import { getJSON } from "./http";
import type { SourceFetchOutput } from "./pool";
import { pastBudget, safeHttpUrl, safeIso, type FetchJson } from "./util";

export type RemoShiftJob = {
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

export type RemoShiftResponse = {
  meta?: {
    total?: number;
    page?: number;
    per?: number;
    refreshed_hourly?: boolean;
    attribution?: string;
  };
  jobs?: RemoShiftJob[];
};

const DEFAULT_SOURCE_BUDGET_MS = 30_000;
const DEFAULT_MAX_INTERN_PAGES = 8; // ~200 internships per cycle
const DEFAULT_MAX_JOB_PAGES = 8; // ~200 jobs per cycle

const TECH_INTERN_RE =
  /\b(software|developer|development|engineer|engineering|data|database|scientist|analyst|analytics|machine learning|ai|ml|deep learning|computer vision|nlp|llm|full[- ]?stack|frontend|front-end|backend|back-end|web|mobile|ios|android|flutter|react|node|cloud|devops|sre|platform|infrastructure|systems?|network|security|cyber ?security|qa|test|tester|quality assurance|automation|product design|ui|ux|ui\/ux|ux\/ui|interaction design|python|java|c\+\+|golang|rust|typescript|javascript|mern|mean|stack|computer science|informatik|computing|it|tech|technology)\b/i;

const INTERN_TITLE_RE =
  /\b(intern|internship|trainee|apprentice|werkstudent|praktikum|working student|stage)\b/i;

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

export type RemoShiftCursor = {
  phase: "intern" | "jobs";
  page: number;
};

export function parseRemoshiftCursor(cursor?: string | null): RemoShiftCursor {
  if (!cursor) return { phase: "intern", page: 1 };
  const jobsMatch = cursor.match(/^jobs?:(\d+)$/);
  if (jobsMatch) {
    const page = Number(jobsMatch[1]);
    return { phase: "jobs", page: Number.isInteger(page) && page >= 1 ? page : 1 };
  }
  const internMatch = cursor.match(/^(?:intern|page):(\d+)$/);
  if (internMatch) {
    const page = Number(internMatch[1]);
    return { phase: "intern", page: Number.isInteger(page) && page >= 1 ? page : 1 };
  }
  return { phase: "intern", page: 1 };
}

export function parsePageCursor(cursor?: string | null): number {
  return parseRemoshiftCursor(cursor).page;
}

function processRemoShiftJob(j: RemoShiftJob): OpportunityInput | null {
  if (!j || !j.title) return null;
  const title = decodeEntities(j.title).trim();
  if (!title) return null;

  const isIntern = INTERN_TITLE_RE.test(title);

  if (isIntern) {
    if (!isTechInternship(title)) return null;
  } else {
    if (!isTechRole(title) || isNonTechRole(title)) return null;
  }

  const jobUrl = safeHttpUrl(j.apply_url) ?? safeHttpUrl(j.detail_url);
  if (!jobUrl) return null;

  const org = decodeEntities(j.company ?? "").trim() || "Technology Company";
  const rawLocation = decodeEntities(j.location ?? "").trim();
  const location = rawLocation || (j.work_anywhere ? "Remote (Worldwide)" : "Remote");
  const openToPakistan = j.work_anywhere ? "yes" : inferOpenToPakistanFromLocation(location);

  const category = isIntern ? "internships" : "jobs";
  const seniority = isIntern
    ? "Entry level"
    : /\b(senior|sr\b|lead|principal|staff|head|director)\b/i.test(title)
      ? "Senior"
      : /\b(junior|jr\b|entry|associate)\b/i.test(title)
        ? "Entry level"
        : "Mid-level";

  const points: string[] = [
    isIntern ? "Remote Internship" : "Remote Tech Job",
    j.work_anywhere ? "Open worldwide" : (location ? `Location: ${location}` : "Remote"),
    j.salary ? `Salary: ${j.salary}` : null,
    j.source ? `Via ${j.source}` : null,
  ].filter((x): x is string => !!x);

  const details = factDetails(points, {
    employment: isIntern ? "Internship" : "Full-time",
    seniority,
    salary: j.salary ?? undefined,
  });

  const description = composeDescription([
    {
      heading: "Overview",
      body: [
        `${isIntern ? "Remote tech internship" : "Remote tech job"} at ${org}.`,
        j.work_anywhere ? "Open to applicants worldwide (work from anywhere)." : `Location constraint: ${location}.`,
        j.source ? `Originally posted on ${j.source}.` : null,
        j.salary ? `Compensation: ${j.salary}.` : null,
        "Apply directly on the employer posting via the link.",
      ].filter((x): x is string => !!x),
    },
    {
      heading: "Eligibility & Details",
      body: [
        isIntern
          ? "Target audience: Students and early-career software/tech applicants."
          : "Target audience: Software engineering and technology professionals.",
        j.work_anywhere ? "Work from anywhere worldwide." : `Eligibility region: ${location}.`,
        `Format: ${isIntern ? "Remote internship" : "Remote job"}.`,
      ],
    },
  ]);

  const externalId = String(j.id ?? jobUrl);
  return {
    source: "remoshift",
    external_id: externalId,
    category,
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
  } satisfies OpportunityInput;
}

/**
 * RemoShift open data API (https://remoshift.com/api/v1/jobs.open).
 * Aggregates live remote tech jobs and internships from 23 sources including ATS feeds (Ashby, Greenhouse, Workday, etc.).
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
  const fetchJSON: FetchJson = opts.fetchJSON ?? ((url) => getJSON(url, undefined, 15_000, 500));
  const maxInternPages = opts.maxPages ?? DEFAULT_MAX_INTERN_PAGES;
  const maxJobPages = opts.maxPages ?? DEFAULT_MAX_JOB_PAGES;
  const budgetMs = opts.budgetMs ?? DEFAULT_SOURCE_BUDGET_MS;
  const paceMs = opts.paceMs ?? 500;
  const cursorInfo = parseRemoshiftCursor(opts.cursor);
  const startedAt = Date.now();

  const out = new Map<string, OpportunityInput>();
  let currentPhase = cursorInfo.phase;
  let startPage = cursorInfo.page;

  // Phase 1: Tech & Engineering Internships
  if (currentPhase === "intern") {
    for (let page = startPage; page <= maxInternPages; page++) {
      if (pastBudget(startedAt, budgetMs)) {
        return { items: [...out.values()], nextCursor: `intern:${page}`, partial: true };
      }

      const url = `https://remoshift.com/api/v1/jobs.open?q=internship&per=25&page=${page}`;
      let data: RemoShiftResponse | null = null;
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          data = (await fetchJSON(url)) as RemoShiftResponse;
          break;
        } catch (e) {
          if (attempt === 1) {
            await new Promise((r) => setTimeout(r, 1_500));
            continue;
          }
          if (page === startPage && out.size === 0) {
            console.warn(`remoshift: intern page ${page} failed: ${(e as Error)?.message}`);
            return { items: [], nextCursor: `intern:${page}`, partial: true };
          }
          console.warn(`remoshift: intern page ${page} failed; keeping ${out.size} items from earlier pages`);
          return { items: [...out.values()], nextCursor: `intern:${page}`, partial: true };
        }
      }

      if (!data) break;

      const jobs = Array.isArray(data?.jobs) ? data.jobs : [];
      if (jobs.length === 0) {
        break;
      }

      for (const j of jobs) {
        const item = processRemoShiftJob(j);
        if (item) {
          out.set(item.external_id, item);
        }
      }

      const total = data?.meta?.total ?? 0;
      if (page * 25 >= total) {
        break;
      }

      if (page < maxInternPages) {
        if (pastBudget(startedAt, budgetMs)) {
          return { items: [...out.values()], nextCursor: `intern:${page + 1}`, partial: true };
        }
        if (paceMs > 0) {
          await new Promise((r) => setTimeout(r, paceMs));
        }
      }
    }

    // Advance to jobs phase
    currentPhase = "jobs";
    startPage = 1;
  }

  // Phase 2: Remote Tech Jobs
  if (currentPhase === "jobs") {
    for (let page = startPage; page <= maxJobPages; page++) {
      if (pastBudget(startedAt, budgetMs)) {
        return { items: [...out.values()], nextCursor: `jobs:${page}`, partial: true };
      }

      const url = `https://remoshift.com/api/v1/jobs.open?per=25&page=${page}`;
      let data: RemoShiftResponse | null = null;
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          data = (await fetchJSON(url)) as RemoShiftResponse;
          break;
        } catch (e) {
          if (attempt === 1) {
            await new Promise((r) => setTimeout(r, 1_500));
            continue;
          }
          if (page === startPage && out.size === 0) {
            console.warn(`remoshift: jobs page ${page} failed: ${(e as Error)?.message}`);
            return { items: [], nextCursor: `jobs:${page}`, partial: true };
          }
          console.warn(`remoshift: jobs page ${page} failed; keeping ${out.size} items from earlier pages`);
          return { items: [...out.values()], nextCursor: `jobs:${page}`, partial: true };
        }
      }

      if (!data) break;

      const jobs = Array.isArray(data?.jobs) ? data.jobs : [];
      if (jobs.length === 0) {
        break;
      }

      for (const j of jobs) {
        const item = processRemoShiftJob(j);
        if (item) {
          out.set(item.external_id, item);
        }
      }

      const total = data?.meta?.total ?? 0;
      if (page * 25 >= total) {
        break;
      }

      if (page < maxJobPages) {
        if (pastBudget(startedAt, budgetMs)) {
          return { items: [...out.values()], nextCursor: `jobs:${page + 1}`, partial: true };
        }
        if (paceMs > 0) {
          await new Promise((r) => setTimeout(r, paceMs));
        }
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
