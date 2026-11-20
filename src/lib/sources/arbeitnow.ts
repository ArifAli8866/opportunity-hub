import type { OpportunityInput } from "../types";
import { extractTags } from "../skills";
import { stripHtml } from "../utils";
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

/** Arbeitnow public job board API (Europe-focused, many remote). */
export async function fetchArbeitnow(pages = 2): Promise<OpportunityInput[]> {
  const out: OpportunityInput[] = [];
  for (let page = 1; page <= pages; page++) {
    const data = await getJSON<{ data: ArbeitnowJob[] }>(
      `https://www.arbeitnow.com/api/job-board-api?page=${page}`,
    );
    for (const j of data.data) {
      const types = j.job_types.join(" ");
      const isIntern = /intern|praktik|werkstudent|working student|trainee|ausbildung/i.test(`${j.title} ${types}`);
      const isResearch = /research|forsch|wissenschaft/i.test(j.title);
      const description = stripHtml(j.description, 900);
      out.push({
        source: "arbeitnow",
        external_id: j.slug,
        category: isIntern ? "internships" : isResearch ? "research" : "jobs",
        title: j.title,
        organization: j.company_name,
        description,
        url: j.url,
        logo_url: null,
        location: j.location || (j.remote ? "Remote" : null),
        is_remote: j.remote,
        is_free: true,
        reward: null,
        tags: extractTags(j.title, j.tags.join(" "), description),
        starts_at: null,
        deadline: null,
        posted_at: new Date(j.created_at * 1000).toISOString(),
      });
    }
  }
  return out;
}
