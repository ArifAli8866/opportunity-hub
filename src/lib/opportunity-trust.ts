import { createHash } from "node:crypto";
import type { StructuredOpportunityDescription } from "./opportunity-schema";
import { pakistanPlace } from "./sources/pakistan";
import type { CostKind, DeadlineState, OpenToPakistan, OpportunityInput, RawSourceRef } from "./types";

const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "ref",
  "fbclid",
  "gclid",
]);

/** Normalize a URL for cross-source deduplication. */
export function canonicalizeUrl(raw: string): string {
  try {
    const u = new URL(raw.trim());
    u.protocol = u.protocol.toLowerCase();
    u.hostname = u.hostname.toLowerCase().replace(/^www\./, "");
    for (const key of [...u.searchParams.keys()]) {
      if (TRACKING_PARAMS.has(key.toLowerCase())) u.searchParams.delete(key);
    }
    u.searchParams.sort();
    const path = u.pathname.replace(/\/+$/, "") || "/";
    const search = u.searchParams.toString();
    return `${u.protocol}//${u.hostname}${path === "/" && !search ? "" : path}${search ? `?${search}` : ""}`;
  } catch {
    return raw.trim().toLowerCase();
  }
}

function normalizeText(s: string | null | undefined): string {
  return (s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/**
 * Deterministic cross-source deduplication key.
 * Primary: canonicalized URL. Fallback when URL is absent: normalized title|org|start_day.
 */
export function computeCanonicalKey(item: Pick<OpportunityInput, "url" | "title" | "organization" | "starts_at">): string {
  const cleanUrl = canonicalizeUrl(item.url);
  if (cleanUrl.startsWith("http://") || cleanUrl.startsWith("https://")) {
    return createHash("sha256").update(`url:${cleanUrl}`).digest("hex").slice(0, 32);
  }
  const startDay = item.starts_at ? item.starts_at.slice(0, 10) : "";
  const raw = `meta:${normalizeText(item.title)}|${normalizeText(item.organization)}|${startDay}`;
  return createHash("sha256").update(raw).digest("hex").slice(0, 32);
}

/** Deterministic hash of raw fetcher fields + description to detect upstream changes. */
export function computeSourceHash(
  item: Pick<
    OpportunityInput,
    | "title"
    | "organization"
    | "url"
    | "location"
    | "is_remote"
    | "is_free"
    | "cost_kind"
    | "reward"
    | "starts_at"
    | "ends_at"
    | "deadline"
    | "description"
    | "category"
  >,
): string {
  const payload = JSON.stringify({
    category: item.category,
    title: item.title.trim(),
    organization: item.organization?.trim() ?? null,
    url: item.url.trim(),
    location: item.location?.trim() ?? null,
    is_remote: item.is_remote,
    is_free: item.is_free,
    cost_kind: item.cost_kind ?? deriveCostKind(item as OpportunityInput),
    reward: item.reward?.trim() ?? null,
    starts_at: item.starts_at ?? null,
    ends_at: item.ends_at ?? null,
    deadline: item.deadline ?? null,
    description: (item.description ?? "").trim(),
  });
  return createHash("sha256").update(payload).digest("hex");
}

export function deriveCostKind(
  item: { source?: string; category: OpportunityInput["category"]; is_free: boolean; cost_kind?: CostKind },
): CostKind {
  if (item.cost_kind) return item.cost_kind;
  if (item.category === "jobs" || item.category === "internships" || item.source === "remotive" || item.source === "arbeitnow") {
    return "free_to_apply";
  }
  if (item.is_free === false) return "paid";
  if (item.is_free === true) return "free_programme";
  return "unknown";
}

export function deriveDeadlineState(
  item: Pick<OpportunityInput, "source" | "category" | "deadline" | "ends_at" | "deadline_state">,
): DeadlineState {
  if (item.deadline_state) return item.deadline_state;
  if (item.deadline || item.ends_at) return "dated";
  if (item.category === "jobs" || item.category === "internships" || item.source === "remotive" || item.source === "arbeitnow") {
    return "rolling";
  }
  return "check_source";
}

export function deriveOpenToPakistan(
  item: Pick<OpportunityInput, "open_to_pakistan" | "location" | "is_remote" | "category" | "source">,
): OpenToPakistan {
  if (item.open_to_pakistan) return item.open_to_pakistan;
  if (pakistanPlace(item.location)) return "yes";
  if (item.source === "gdg") return "yes";
  return "unknown";
}

function richnessScore(item: OpportunityInput): number {
  let s = 0;
  if (item.deadline) s += 4;
  if (item.ends_at) s += 2;
  if (pakistanPlace(item.location)) s += 2;
  if ((item.description ?? "").length > 400) s += 1;
  if (item.reward) s += 1;
  return s;
}

/**
 * Collapse cross-source duplicates sharing a canonical_key, preferring the richer record
 * and preserving all contributing (source, external_id, url) refs in `raw_sources`.
 */
export function dedupeCrossSource(items: OpportunityInput[]): OpportunityInput[] {
  const groups = new Map<string, { winner: OpportunityInput; refs: RawSourceRef[] }>();
  for (const item of items) {
    const key = item.canonical_key ?? computeCanonicalKey(item);
    const ref: RawSourceRef = { source: item.source, external_id: item.external_id, url: item.url };
    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, { winner: { ...item, canonical_key: key }, refs: [ref] });
      continue;
    }
    const alreadyRef = existing.refs.some((r) => r.source === ref.source && r.external_id === ref.external_id);
    if (!alreadyRef) existing.refs.push(ref);
    if (richnessScore(item) > richnessScore(existing.winner)) {
      existing.winner = { ...item, canonical_key: key };
    }
  }
  return [...groups.values()].map(({ winner, refs }) => ({
    ...winner,
    raw_sources: refs,
  }));
}

/**
 * Fetcher-wins-over-Gemini merge:
 * Gemini may rewrite structure, but never overrides a date, URL, prize, location,
 * cost rule, or country rule that the fetcher deterministically parsed.
 */
export function mergeFetcherOverGemini(
  item: {
    source?: string;
    category: OpportunityInput["category"];
    is_remote: boolean;
    is_free: boolean;
    location: string | null;
    reward: string | null;
    cost_kind?: CostKind;
    open_to_pakistan?: OpenToPakistan;
  },
  structured: StructuredOpportunityDescription,
): StructuredOpportunityDescription {
  const costKind = deriveCostKind(item);
  const openPk = item.open_to_pakistan ?? (pakistanPlace(item.location) ? "yes" : undefined);

  return {
    ...structured,
    eligibility: {
      ...structured.eligibility,
      open_to_pakistan: openPk ?? structured.eligibility.open_to_pakistan,
    },
    compensation: {
      ...structured.compensation,
      amount_text: item.reward?.trim() || structured.compensation.amount_text,
      is_free_to_apply: costKind === "free_to_apply" ? true : structured.compensation.is_free_to_apply,
      funding_type:
        costKind === "free_to_apply" && structured.compensation.funding_type === "free_learning"
          ? "salary"
          : structured.compensation.funding_type,
    },
  };
}

/**
 * Guard against wiping a source when an upstream API returns 0 or <20% of its last good count.
 */
export function isSourceDegraded(currentCount: number, lastGoodCount: number | null): boolean {
  if (lastGoodCount == null || lastGoodCount < 5) return false;
  if (currentCount === 0) return true;
  return currentCount < Math.ceil(lastGoodCount * 0.2);
}
