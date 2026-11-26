import type { OpportunityInput } from "../types";
import { extractTags } from "../skills";
import { buildJobDescription, decodeEntities, htmlToText, jobDetails } from "../details";
import { isTechRole } from "../tech";
import { getJSON } from "./http";

type ArbeitnowJob = {
  slug: string;
  company_name: string;
  title: string;
  description: string;
  remote: boolean;
  url: string;
  tags: string[];
  job_types: string[];
  location: string;
  created_at: number;
};

/**
 * Arbeitnow public job board API (Europe-focused, many remote). Tech roles only: about a
 * quarter of the board is tech, so four pages (~1,200 postings) are read to find them.
 * Every listing here is a paid position at a company, so it is a job, or an internship when
 * the posting says so (intern, Praktikum, Werkstudent, trainee). A "Research Scientist" job
 * is still a job: the Research category is for research programmes and fellowships.
 */
export async function fetchArbeitnow(pages = 4): Promise<OpportunityInput[]> {
  const out: OpportunityInput[] = [];
  for (let page = 1; page <= pages; page++) {
    const data = await getJSON<{ data: ArbeitnowJob[] }>(
      `https://www.arbeitnow.com/api/job-board-api?page=${page}`,
    );
    for (const j of data.data) {
      // Wayfind lists tech opportunities only (see src/lib/tech.ts).
      if (!isTechRole(j.title)) continue;
      const types = j.job_types.join(" ");
      const isIntern = /\bintern(ship)?\b|praktik|werkstudent|working student|trainee|ausbildung|student college/i.test(`${j.title} ${types}`);
      // Lever's public demo company posts fake "testing jobs"; never show them.
      if (/lever implementation training|these jobs are testing jobs/i.test(`${j.company_name} ${j.description}`)) continue;
      const title = decodeEntities(j.title).trim();
      const org = decodeEntities(j.company_name).trim();
      const location = j.location || (j.remote ? "Remote" : null);
      const details = jobDetails({ title, html: j.description, types: j.job_types });
      const fullPlain = htmlToText(j.description, 12_000);
      const description = buildJobDescription({ html: j.description, details, location, isRemote: j.remote });
      out.push({
        source: "arbeitnow",
        external_id: j.slug,
        category: isIntern ? "internships" : "jobs",
        title,
        organization: org,
        description,
        url: j.url,
        logo_url: null,
        location,
        is_remote: j.remote,
        is_free: true,
        cost_kind: "free_to_apply",
        deadline_state: "rolling",
        reward: details.salary ?? null,
        tags: extractTags(title, j.tags.join(" "), fullPlain),
        details,
        starts_at: null,
        deadline: null,
        posted_at: new Date(j.created_at * 1000).toISOString(),
      });
    }
    if (data.data.length === 0) break;
    // A short pause between pages keeps us a light client of their API.
    if (page < pages) await new Promise((r) => setTimeout(r, 1_000));
  }
  return out;
}
