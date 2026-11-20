import type { OpportunityInput } from "../types";
import { getJSON } from "./http";

const hours = (sec: number) => {
  const h = sec / 3600;
  return h >= 24 ? `${Math.round(h / 24)} days` : `${+h.toFixed(1)} hours`;
};

export async function fetchCodeforces(): Promise<OpportunityInput[]> {
  const data = await getJSON<{
    result: { id: number; name: string; type: string; phase: string; durationSeconds: number; startTimeSeconds?: number }[];
  }>("https://codeforces.com/api/contest.list?gym=false");
  return data.result
    .filter((c) => c.phase === "BEFORE" && c.startTimeSeconds)
    .map((c) => {
      const start = new Date(c.startTimeSeconds! * 1000);
      const div = c.name.match(/Div\. ?(\d)/)?.[1];
      return {
        source: "codeforces",
        external_id: String(c.id),
        category: "competitions",
        title: c.name,
        organization: "Codeforces",
        description: `${c.type} format · ${hours(c.durationSeconds)}${div ? ` · Division ${div}` : ""}. Rated competitive programming contest.`,
        url: `https://codeforces.com/contests/${c.id}`,
        logo_url: null,
        location: "Online",
        is_remote: true,
        is_free: true,
        reward: "Rating",
        tags: ["algorithms", "c++", "python", "java", ...(div === "3" || div === "4" ? ["beginner friendly"] : [])],
        starts_at: start.toISOString(),
        deadline: start.toISOString(),
        posted_at: null,
      } satisfies OpportunityInput;
    });
}

export async function fetchLeetCode(): Promise<OpportunityInput[]> {
  const data = await getJSON<{
    data: { upcomingContests: { title: string; titleSlug: string; startTime: number; duration: number }[] };
  }>("https://leetcode.com/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json", Referer: "https://leetcode.com/contest/" },
    body: JSON.stringify({ query: "{ upcomingContests { title titleSlug startTime duration } }" }),
  });
  return data.data.upcomingContests.map((c) => {
    const start = new Date(c.startTime * 1000);
    return {
      source: "leetcode",
      external_id: c.titleSlug,
      category: "competitions",
      title: `LeetCode ${c.title}`,
      organization: "LeetCode",
      description: `${hours(c.duration)} contest with 4 algorithmic problems. Great for interview preparation.`,
      url: `https://leetcode.com/contest/${c.titleSlug}`,
      logo_url: null,
      location: "Online",
      is_remote: true,
      is_free: true,
      reward: "Rating + LeetCoins",
      tags: ["algorithms", "beginner friendly", "python", "java", "c++", "javascript"],
      starts_at: start.toISOString(),
      deadline: start.toISOString(),
      posted_at: null,
    } satisfies OpportunityInput;
  });
}

export async function fetchCodeChef(): Promise<OpportunityInput[]> {
  const data = await getJSON<{
    future_contests: {
      contest_code: string;
      contest_name: string;
      contest_start_date_iso: string;
      contest_duration: string;
    }[];
  }>("https://www.codechef.com/api/list/contests/all?sort_by=START&sorting_order=asc&offset=0&mode=all");
  return data.future_contests.map((c) => {
    const start = new Date(c.contest_start_date_iso);
    return {
      source: "codechef",
      external_id: c.contest_code,
      category: "competitions",
      title: c.contest_name,
      organization: "CodeChef",
      description: `${hours(Number(c.contest_duration) * 60)} contest on CodeChef.`,
      url: `https://www.codechef.com/${c.contest_code}`,
      logo_url: null,
      location: "Online",
      is_remote: true,
      is_free: true,
      reward: /rated/i.test(c.contest_name) || /START/.test(c.contest_code) ? "Rating" : null,
      tags: ["algorithms", "c++", "python", "java", ...(/DSA|Starters/i.test(c.contest_name) ? ["beginner friendly"] : [])],
      starts_at: start.toISOString(),
      deadline: start.toISOString(),
      posted_at: null,
    } satisfies OpportunityInput;
  });
}
