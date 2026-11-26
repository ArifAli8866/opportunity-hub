import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canonicalizeUrl,
  canonicalKeys,
  computeCanonicalKey,
  computeSourceHash,
  dedupeCrossSource,
  deriveCostKind,
  deriveDeadlineState,
  deriveOpenToPakistan,
  inferOpenToPakistanFromLocation,
  isSourceDegraded,
  mergeFetcherOverGemini,
} from "../src/lib/opportunity-trust";
import { buildFallbackStructuredDescription } from "../src/lib/opportunity-schema";
import type { OpportunityInput } from "../src/lib/types";

function baseItem(overrides: Partial<OpportunityInput> = {}): OpportunityInput {
  return {
    source: "devpost",
    external_id: "123",
    category: "hackathons",
    title: "Global AI Hackathon",
    organization: "Devpost Org",
    description: "Build AI apps.",
    url: "https://devpost.com/hackathons/global-ai",
    logo_url: null,
    location: "Online",
    is_remote: true,
    is_free: true,
    reward: "$5,000",
    tags: ["ai"],
    starts_at: "2026-12-01T00:00:00.000Z",
    ends_at: "2026-12-10T23:59:00.000Z",
    deadline: "2026-12-10T23:59:00.000Z",
    posted_at: null,
    ...overrides,
  };
}

describe("opportunity-trust helpers", () => {
  it("canonicalizeUrl strips www, trailing slash, and tracking params", () => {
    assert.equal(
      canonicalizeUrl("https://www.Example.com/events/hack/?utm_source=x&ref=abc&id=42/"),
      "https://example.com/events/hack?id=42%2F",
    );
    assert.equal(
      canonicalizeUrl("https://www.devpost.com/hackathons/global-ai/?utm_medium=cpc"),
      "https://devpost.com/hackathons/global-ai",
    );
  });

  it("computeCanonicalKey matches identical URLs across sources", () => {
    const a = baseItem({ source: "devpost", external_id: "1", url: "https://www.mlh.com/events/hack-x/?utm_source=dp" });
    const b = baseItem({ source: "mlh", external_id: "2", url: "https://mlh.com/events/hack-x/" });
    assert.equal(computeCanonicalKey(a), computeCanonicalKey(b));
  });

  it("canonicalKeys returns URL and metadata keys, and computeCanonicalKey prefers URL", () => {
    const item = baseItem({ url: "https://mlh.com/events/hack-x/" });
    const keys = canonicalKeys(item);
    assert.equal(keys.length, 2);
    assert.equal(keys[0], computeCanonicalKey(item));
    assert.equal(canonicalKeys(baseItem({ starts_at: null })).length, 1);
  });

  it("dedupeCrossSource unions different URLs sharing title + organization + start day", () => {
    const poor = baseItem({
      source: "mlh",
      external_id: "mlh-42",
      url: "https://mlh.com/events/global-ai-hackathon",
      deadline: null,
      description: "Short.",
    });
    const rich = baseItem({
      source: "devpost",
      external_id: "dp-42",
      url: "https://devpost.com/opportunities/global-ai-hackathon",
      deadline: "2026-12-10T23:59:00.000Z",
      description: "A".repeat(500),
    });
    const result = dedupeCrossSource([poor, rich]);
    assert.equal(result.length, 1);
    assert.equal(result[0]!.source, "devpost");
    assert.equal(result[0]!.external_id, "dp-42");
    assert.deepEqual(
      result[0]!.raw_sources?.map((r) => `${r.source}:${r.external_id}`).sort(),
      ["devpost:dp-42", "mlh:mlh-42"],
    );
    assert.equal(result[0]!.dedupe_keys?.length, 3);
    assert.equal(result[0]!.canonical_key, computeCanonicalKey(rich));
  });

  it("dedupeCrossSource collapses same URL and keeps richer record + raw_sources", () => {
    const poor = baseItem({
      source: "mlh",
      external_id: "mlh-1",
      url: "https://example.com/hack/",
      deadline: null,
      description: "Short.",
    });
    const rich = baseItem({
      source: "devpost",
      external_id: "dp-9",
      url: "https://www.example.com/hack?utm_source=x",
      deadline: "2026-12-20T00:00:00.000Z",
      description: "A".repeat(500),
    });
    const result = dedupeCrossSource([poor, rich]);
    assert.equal(result.length, 1);
    assert.equal(result[0]!.source, "devpost");
    assert.equal(result[0]!.raw_sources?.length, 2);
  });

  it("computeSourceHash changes when deadline or title changes and stays stable otherwise", () => {
    const a = baseItem();
    const b = baseItem();
    const c = baseItem({ deadline: "2026-12-25T23:59:00.000Z" });
    assert.equal(computeSourceHash(a), computeSourceHash(b));
    assert.notEqual(computeSourceHash(a), computeSourceHash(c));
  });

  it("computeSourceHash covers tags (order-insensitive), logo_url, and posted_at", () => {
    const base = baseItem();
    assert.notEqual(computeSourceHash(base), computeSourceHash(baseItem({ tags: ["ai", "ml"] })));
    assert.notEqual(computeSourceHash(base), computeSourceHash(baseItem({ logo_url: "https://cdn.example/logo.png" })));
    assert.notEqual(computeSourceHash(base), computeSourceHash(baseItem({ posted_at: "2026-11-20T00:00:00.000Z" })));
    assert.equal(
      computeSourceHash(baseItem({ tags: ["ai", "ml"] })),
      computeSourceHash(baseItem({ tags: ["ml", "ai"] })),
    );
  });

  it("inferOpenToPakistanFromLocation reads country and remote markers", () => {
    assert.equal(inferOpenToPakistanFromLocation("USA Only"), "no");
    assert.equal(inferOpenToPakistanFromLocation("Worldwide"), "yes");
    assert.equal(inferOpenToPakistanFromLocation("Remote"), "unknown");
    assert.equal(inferOpenToPakistanFromLocation("Lahore, Pakistan"), "yes");
    assert.equal(inferOpenToPakistanFromLocation("EMEA"), "no");
    assert.equal(inferOpenToPakistanFromLocation("Anywhere"), "yes");
    assert.equal(inferOpenToPakistanFromLocation("Remote - Europe"), "no");
    assert.equal(inferOpenToPakistanFromLocation(""), "unknown");
    assert.equal(inferOpenToPakistanFromLocation(null), "unknown");
  });

  it("deriveCostKind distinguishes free_to_apply jobs from free_programme courses", () => {
    assert.equal(deriveCostKind(baseItem({ source: "remotive", category: "jobs", is_free: true })), "free_to_apply");
    assert.equal(deriveCostKind(baseItem({ source: "arbeitnow", category: "internships", is_free: true })), "free_to_apply");
    assert.equal(deriveCostKind(baseItem({ source: "mslearn", category: "courses", is_free: true })), "free_programme");
    assert.equal(deriveCostKind(baseItem({ source: "curated", category: "courses", is_free: false })), "paid");
  });

  it("deriveDeadlineState marks undated curated items as check_source", () => {
    assert.equal(deriveDeadlineState(baseItem({ source: "curated", deadline: null, ends_at: null })), "check_source");
    assert.equal(deriveDeadlineState(baseItem({ source: "remotive", category: "jobs", deadline: null, ends_at: null })), "rolling");
    assert.equal(deriveDeadlineState(baseItem({ deadline: "2026-12-10T00:00:00.000Z" })), "dated");
  });

  it("deriveOpenToPakistan respects explicit fetcher value", () => {
    assert.equal(deriveOpenToPakistan(baseItem({ open_to_pakistan: "no" })), "no");
    assert.equal(deriveOpenToPakistan(baseItem({ location: "Lahore, Pakistan" })), "yes");
  });

  it("mergeFetcherOverGemini enforces fetcher-wins on open_to_pakistan and reward", () => {
    const item = baseItem({ open_to_pakistan: "no", reward: "$10,000" });
    const geminiPayload = buildFallbackStructuredDescription(item);
    geminiPayload.eligibility.open_to_pakistan = "yes";
    geminiPayload.compensation.amount_text = "$100";
    const merged = mergeFetcherOverGemini(item, geminiPayload);
    assert.equal(merged.eligibility.open_to_pakistan, "no");
    assert.equal(merged.compensation.amount_text, "$10,000");
  });

  it("isSourceDegraded detects empty or <20% drops when last good count >= 5", () => {
    assert.equal(isSourceDegraded(0, 40), true);
    assert.equal(isSourceDegraded(5, 40), true);
    assert.equal(isSourceDegraded(15, 40), false);
    assert.equal(isSourceDegraded(0, 2), false);
    assert.equal(isSourceDegraded(0, null), false);
  });
});
