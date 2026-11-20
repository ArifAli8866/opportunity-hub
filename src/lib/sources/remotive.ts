import type { OpportunityInput } from "../types";
import { extractTags } from "../skills";
import { stripHtml } from "../utils";
import { getJSON } from "./http";

type RemotiveJob = {
  id: number;
  url: string;
  title: string;
  company_name: string;
  company_logo?: string;
  category: string;
  tags: string[];
  job_type: string;
  publication_date: string;
  candidate_required_location: string;
  salary: string;
  description: string;
};

/** Remotive public API — remote jobs. Jobs link back to remotive.com as required by their terms. */
export async function fetchRemotive(): Promise<OpportunityInput[]> {
  const data = await getJSON<{ jobs: RemotiveJob[] }>("https://remotive.com/api/remote-jobs?limit=300");
  return data.jobs.map((j) => {
    const isIntern = /intern(ship)?\b|trainee|apprentice/i.test(j.title) || j.job_type === "internship";
    const isResearch = /research(er)?\b|scientist/i.test(j.title);
    const description = stripHtml(j.description, 900);
    return {
      source: "remotive",
      external_id: String(j.id),
      category: isIntern ? "internships" : isResearch ? "research" : "jobs",
      title: j.title,
      organization: j.company_name,
      description,
      url: j.url,
      logo_url: j.company_logo ?? null,
      location: j.candidate_required_location || "Remote",
      is_remote: true,
      is_free: true,
      reward: j.salary || null,
      tags: [...new Set([...extractTags(j.title, j.category, j.tags.join(" "), description), ...(j.job_type ? [j.job_type.replace("_", " ")] : [])])],
      starts_at: null,
      deadline: null,
      posted_at: new Date(j.publication_date + "Z").toISOString(),
    } satisfies OpportunityInput;
  });
}
