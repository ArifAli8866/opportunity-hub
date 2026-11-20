import type { OpportunityInput } from "../types";
import { extractTags } from "../skills";
import { stripHtml } from "../utils";
import { getJSON } from "./http";

type CourseraCourse = {
  id: string;
  slug: string;
  name: string;
  description?: string;
  photoUrl?: string;
  workload?: string;
  domainTypes?: { domainId: string; subdomainId: string }[];
};

/** Coursera public catalog. Most courses are free to audit; certificates are paid. */
export async function fetchCoursera(total = 400): Promise<OpportunityInput[]> {
  const out: OpportunityInput[] = [];
  for (let start = 0; start < total; start += 100) {
    const data = await getJSON<{ elements: CourseraCourse[] }>(
      `https://api.coursera.org/api/courses.v1?start=${start}&limit=100&fields=description,photoUrl,workload,domainTypes,slug`,
    );
    for (const c of data.elements) {
      const domains = (c.domainTypes ?? []).map((d) => `${d.domainId} ${d.subdomainId}`.replace(/-/g, " ")).join(" ");
      const tags = extractTags(c.name, domains, c.description);
      if (!tags.length) continue; // keep the catalog relevant to the tag vocabulary
      out.push({
        source: "coursera",
        external_id: c.id,
        category: "courses",
        title: c.name,
        organization: "Coursera",
        description: stripHtml(c.description, 500),
        url: `https://www.coursera.org/learn/${c.slug}`,
        logo_url: c.photoUrl ?? null,
        location: "Online",
        is_remote: true,
        is_free: true,
        reward: c.workload ? `Free to audit · ${c.workload}` : "Free to audit",
        tags,
        starts_at: null,
        deadline: null,
        posted_at: null,
      });
    }
  }
  return out;
}
