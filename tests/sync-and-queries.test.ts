import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { opportunityChips, opportunityTiming } from "../src/lib/opportunity-facts";
import { listCategory, getTopMatches } from "../src/lib/queries";
import { syncFetchPhase, syncEnrichPhase } from "../src/lib/sync";
import type { Opportunity, OpportunityInput, Profile } from "../src/lib/types";

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: "user-1",
    email: "student@example.pk",
    full_name: "Ali",
    avatar_url: null,
    avatar_preset: null,
    user_type: "student",
    headline: "BSCS Student",
    current_level: "undergraduate",
    education: "BS Computer Science",
    goals: "Software engineering internship",
    location: "Lahore",
    country: "Pakistan",
    open_to_remote: true,
    skills: ["python", "typescript"],
    interests: ["ai", "web"],
    preferred_categories: ["hackathons", "jobs", "courses"],
    experience: [],
    resume_path: null,
    resume_summary: null,
    ai_profile: null,
    onboarded: true,
    plan: "free",
    email_notifications: false,
    created_at: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

describe("opportunity-facts timing & cost_kind", () => {
  it("curated Chevening fixture never produces Open now and asks to check official page", () => {
    const t = opportunityTiming({
      category: "scholarships",
      source: "curated",
      starts_at: null,
      ends_at: null,
      deadline: null,
      deadline_state: "check_source",
      reward: "Fully funded",
      is_free: true,
      cost_kind: "free_programme",
      posted_at: null,
    });
    assert.notEqual(t.status, "Open now");
    assert.ok(t.primary.includes("Deadline not listed") || t.secondary?.includes("official page"));
  });

  it("opportunityChips never labels free_to_apply job as Free", () => {
    const chips = opportunityChips({
      category: "jobs",
      source: "remotive",
      starts_at: null,
      ends_at: null,
      deadline: null,
      reward: null,
      is_free: true,
      cost_kind: "free_to_apply",
      posted_at: "2026-11-20T00:00:00Z",
    });
    assert.equal(chips.some((c) => c.kind === "cost" && c.text === "Free"), false);
  });
});

describe("queries listCategory & getTopMatches", () => {
  it("listCategory filters free by cost_kind=free_programme and counts past 1500 with DB range", async () => {
    const filtersSeen: Array<{ op: string; args: unknown[] }> = [];
    const fakeOpp: Opportunity = {
      id: "opp-1",
      source: "mslearn",
      external_id: "ms-1",
      category: "courses",
      title: "Azure Fundamentals",
      organization: "Microsoft Learn",
      description: "Free course",
      url: "https://learn.microsoft.com/1",
      logo_url: null,
      location: "Online",
      is_remote: true,
      is_free: true,
      cost_kind: "free_programme",
      deadline_state: "rolling",
      open_to_pakistan: "yes",
      reward: "Badge",
      tags: ["cloud"],
      starts_at: null,
      ends_at: null,
      deadline: null,
      posted_at: null,
      created_at: "2026-11-25T00:00:00Z",
    };

    const builder: Record<string, (...args: unknown[]) => unknown> = {
      select: (...args: unknown[]) => {
        filtersSeen.push({ op: "select", args });
        return builder;
      },
      eq: (...args: unknown[]) => {
        filtersSeen.push({ op: "eq", args });
        return builder;
      },
      or: (...args: unknown[]) => {
        filtersSeen.push({ op: "or", args });
        return builder;
      },
      order: (...args: unknown[]) => {
        filtersSeen.push({ op: "order", args });
        return builder;
      },
      range: (...args: unknown[]) => {
        filtersSeen.push({ op: "range", args });
        return Promise.resolve({ data: [fakeOpp], count: 1650, error: null });
      },
      limit: (...args: unknown[]) => {
        filtersSeen.push({ op: "limit", args });
        return Promise.resolve({ data: [fakeOpp], count: 1650, error: null });
      },
    };

    const mockSupabase = { from: () => builder } as never;
    const res = await listCategory(mockSupabase, makeProfile(), "courses", { free: true, sort: "newest", page: 2 });

    assert.equal(res.total, 1650);
    assert.ok(filtersSeen.some((f) => f.op === "eq" && f.args[0] === "cost_kind" && f.args[1] === "free_programme"));
    assert.ok(filtersSeen.some((f) => f.op === "order"));
    assert.ok(filtersSeen.some((f) => f.op === "range" && f.args[0] === 24 && f.args[1] === 47));
  });

  it("getTopMatches excludes open_to_pakistan = no", async () => {
    const blocked: Opportunity = {
      id: "opp-daad",
      source: "curated",
      external_id: "daad-rise",
      category: "research",
      title: "DAAD RISE Germany",
      organization: "DAAD",
      description: "US/CA/UK/IE only",
      url: "https://www.daad.de/rise/en/",
      logo_url: null,
      location: "Germany",
      is_remote: false,
      is_free: true,
      cost_kind: "free_programme",
      deadline_state: "check_source",
      open_to_pakistan: "no",
      reward: "Stipend",
      tags: ["research"],
      starts_at: null,
      ends_at: null,
      deadline: null,
      posted_at: null,
      created_at: "2026-11-25T00:00:00Z",
    };

    const builder: Record<string, (...args: unknown[]) => unknown> = {
      select: () => builder,
      eq: () => builder,
      order: () => builder,
      limit: () => Promise.resolve({ data: [{ score: 85, reasons: ["Research"], opportunity: blocked }], error: null }),
    };

    const res = await getTopMatches({ from: () => builder } as never, "user-1", 60, makeProfile());
    assert.equal(res.length, 0);
  });
});

describe("syncFetchPhase & syncEnrichPhase", () => {
  it("updates changed deadline on existing row, skips Gemini when hash unchanged, and does not prune on empty degraded fetch", async () => {
    const existingRows = [
      {
        id: "row-1",
        source: "devpost",
        external_id: "dp-1",
        description: "{}",
        source_hash: "old-hash",
        updated_at: "2026-11-26T00:00:00Z",
        last_seen_at: "2026-11-26T00:00:00Z",
        enrichment_source: "gemini",
      },
      {
        id: "row-2",
        source: "remotive",
        external_id: "rem-1",
        description: "{}",
        source_hash: "same",
        updated_at: "2026-11-25T00:00:00Z",
        last_seen_at: "2026-11-25T00:00:00Z",
        enrichment_source: "gemini",
      },
    ];

    const upsertedRows: unknown[] = [];
    const deletedFilters: unknown[] = [];

    const makeBuilder = (table: string) => {
      const b: Record<string, (...args: unknown[]) => unknown> = {
        insert: () => ({ select: () => ({ single: () => Promise.resolve({ data: { id: "run-1" }, error: null }) }) }),
        select: () => b,
        in: () => b,
        eq: (...args: unknown[]) => {
          if (table === "sync_runs") return b;
          deletedFilters.push({ table, eq: args });
          return b;
        },
        not: () => b,
        lt: () => Promise.resolve({ data: [], error: null }),
        order: () => b,
        limit: () => Promise.resolve({
          data: table === "sync_runs" ? [{ results: { results: [{ source: "remotive", ok: true, count: 40, degraded: false }] } }] : [],
          error: null,
        }),
        range: () => Promise.resolve({ data: existingRows, error: null }),
        update: () => ({ in: () => Promise.resolve({ error: null }), eq: () => Promise.resolve({ error: null }) }),
        upsert: (...args: unknown[]) => {
          const rows = args[0] as unknown[];
          upsertedRows.push(...rows);
          return Promise.resolve({ error: null });
        },
        delete: () => {
          const del: Record<string, unknown> = {
            then: (resolve: (v: unknown) => void) => resolve({ error: null }),
            in: (...a: unknown[]) => {
              deletedFilters.push({ table, in: a });
              return del;
            },
            not: () => del,
            eq: (...a: unknown[]) => {
              deletedFilters.push({ table, eq: a });
              return del;
            },
            lt: () => Promise.resolve({ error: null }),
          };
          return del;
        },
      };
      return b;
    };

    const mockAdmin = { from: (t: string) => makeBuilder(t) } as never;

    const changedItem: OpportunityInput = {
      source: "devpost",
      external_id: "dp-1",
      category: "hackathons",
      title: "AI Hack",
      organization: "Org",
      description: "Build",
      url: "https://devpost.com/1",
      logo_url: null,
      location: "Online",
      is_remote: true,
      is_free: true,
      reward: "$1000",
      tags: ["ai"],
      starts_at: "2026-12-01T00:00:00Z",
      ends_at: "2026-12-20T23:59:00Z",
      deadline: "2026-12-20T23:59:00Z",
      posted_at: null,
    };

    // Remotive returns 0 (degraded compared to 40) -> must NOT delete row-2
    const fetchResult = await syncFetchPhase(mockAdmin, {
      tier: "fast",
      pruneMode: "immediate",
      fetchOverride: async () => ({
        items: [changedItem],
        results: [
          { source: "devpost", ok: true, count: 1 },
          { source: "remotive", ok: true, count: 0 },
        ],
      }),
    });

    assert.equal(fetchResult.updatedCount, 1);
    assert.equal(upsertedRows.length, 1);
    const remotiveRes = fetchResult.results.find((r) => r.source === "remotive");
    assert.equal(remotiveRes?.degraded, true);
    assert.equal(
      deletedFilters.some((d) => JSON.stringify(d).includes("row-2")),
      false,
      "degraded remotive fetch must not prune row-2",
    );

    // Enrich phase with 0 pending rows makes 0 Gemini calls
    const enrichResult = await syncEnrichPhase(mockAdmin, { batchSize: 10 });
    assert.equal(enrichResult.geminiApiCalls, 0);
  });
});
