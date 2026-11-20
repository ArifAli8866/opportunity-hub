import { CATEGORY_META } from "./categories";
import { normalizeTerms } from "./skills";
import type { Category, Profile } from "./types";

export type MatchableOpportunity = {
  id: string;
  category: Category;
  title: string;
  tags: string[];
  location: string | null;
  is_remote: boolean;
  deadline: string | null;
  posted_at: string | null;
};

type MatchProfile = Pick<
  Profile,
  "skills" | "interests" | "preferred_categories" | "user_type" | "location" | "country" | "open_to_remote"
>;

const SENIOR = /\b(senior|sr\.?|lead|principal|staff|head of|director|vp|manager)\b/i;

export function buildMatcher(profile: MatchProfile) {
  const terms = normalizeTerms([...profile.skills, ...profile.interests]);
  const termSet = new Set(terms);
  const place = [profile.country, profile.location]
    .filter(Boolean)
    .flatMap((p) => p!.split(/[,/]/))
    .map((p) => p.trim().toLowerCase())
    .filter((p) => p.length > 2);
  const prefs = new Set(profile.preferred_categories);
  const now = Date.now();

  return function score(o: MatchableOpportunity): { score: number; reasons: string[] } {
    const reasons: string[] = [];
    let s = 0;

    // Skills / interests overlap (dominant signal)
    const title = o.title.toLowerCase();
    const hits = new Set<string>();
    for (const t of o.tags) if (termSet.has(t.toLowerCase())) hits.add(t.toLowerCase());
    for (const t of terms) if (t.length > 2 && title.includes(t)) hits.add(t);
    if (hits.size) {
      s += Math.min(1, hits.size / 3) * 55;
      reasons.push(`Matches your skills: ${[...hits].slice(0, 4).join(", ")}`);
    }

    // Category preference / audience fit
    if (prefs.has(o.category)) {
      s += 20;
      reasons.push(`You follow ${CATEGORY_META[o.category].label.toLowerCase()}`);
    } else {
      const aud = CATEGORY_META[o.category].audience;
      if (aud === "both" || aud === profile.user_type) s += 8;
    }

    // Location
    const loc = (o.location ?? "").toLowerCase();
    if (place.length && place.some((p) => loc.includes(p))) {
      s += 12;
      reasons.push(`Located in ${o.location}`);
    } else if (o.is_remote && profile.open_to_remote) {
      s += 10;
      reasons.push("Remote / online");
    } else if (/worldwide|anywhere|multiple/i.test(loc)) {
      s += 6;
    }

    // Timeliness
    if (o.deadline) {
      const days = (new Date(o.deadline).getTime() - now) / 86_400_000;
      if (days > 0 && days <= 45) {
        s += 8;
        reasons.push(`Closes in ${Math.ceil(days)} days`);
      }
    }
    if (o.posted_at && now - new Date(o.posted_at).getTime() < 14 * 86_400_000) s += 5;

    // Level fit
    if (profile.user_type === "student") {
      if (SENIOR.test(o.title)) s -= 25;
      if (o.tags.includes("beginner friendly")) {
        s += 5;
        reasons.push("Beginner friendly");
      }
    }

    return { score: Math.max(0, Math.min(100, Math.round(s))), reasons };
  };
}
