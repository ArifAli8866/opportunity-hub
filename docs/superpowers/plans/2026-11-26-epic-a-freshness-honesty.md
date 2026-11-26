# Epic A: Freshness & Honesty Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Wayfind's sync pipeline, database schema, fetchers, and queries honest, incremental, timeout-safe, and free of stale/duplicated/mislabelled listings (Defects 1–13).

**Architecture:** Split `/api/sync` into `phase=fetch`, `phase=enrich`, and `phase=refresh`; add dedicated trust columns (`source_hash`, `last_seen_at`, `cost_kind`, `deadline_state`, `canonical_key`, `enrichment_source`, `open_to_pakistan`, `raw_sources`); enforce fetcher-wins-over-Gemini; add cross-source dedup, GDG partial checkpointing, degraded-source pruning guard, and DB-level `listCategory` sorting/pagination.

**Tech Stack:** Next.js 16 App Router, TypeScript 5, Supabase Postgres, Node 26 native test runner (`node --test`), Gemini API.

**Spec:** `docs/prd-opportunity-trust.md` & `docs/architecture-opportunity-trust.md`

## Global Constraints
- Never bypass `robots.txt`, Cloudflare, 403/429, or a site's terms. Keep `WayfindBot` and `polite.ts`.
- Fetcher-parsed dates, URLs, prizes, locations, and country rules overwrite Gemini on conflict.
- Undated curated programmes must use `deadline_state = 'check_source'` and never render `"Open now"`.
- Jobs are `cost_kind = 'free_to_apply'`, never `'free_programme'`.
- `npm test` and `npm run build` must pass before Epic A is marked done.

---

### Task 1: Schema Migration & Core Types
- **Create:** `supabase/migrations/0007_opportunity_trust.sql`
- **Modify:** `src/lib/types.ts`
- Add `CostKind`, `DeadlineState`, `EnrichmentSource`, `OpenToPakistan`, `RawSourceRef`, and corresponding fields on `Opportunity` & `OpportunityInput`.

### Task 2: Trust Helpers & Fetcher-Wins Merge (TDD)
- **Create:** `src/lib/opportunity-trust.ts`
- **Test:** `tests/opportunity-trust.test.ts`
- Implement `canonicalizeUrl`, `computeCanonicalKey`, `computeSourceHash`, `deriveCostKind`, `deriveDeadlineState`, `deriveOpenToPakistan`, `mergeFetcherOverGemini`, and `isSourceDegraded`.
- Write failing-first tests for all functions, run `npm test` to confirm failure, implement, re-run to pass.

### Task 3: Fetcher Fixes (GDG, Arbeitnow, Remotive, Curated, Contests)
- **Modify:** `src/lib/sources/gdg.ts`, `src/lib/sources/index.ts`, `src/lib/sources/arbeitnow.ts`, `src/lib/sources/remotive.ts`, `src/lib/sources/curated.ts`, `src/lib/sources/contests.ts`
- **Test:** `tests/fetchers.test.ts`
- GDG partial checkpointing on budget expiry; `fetchArbeitnow(4)`; `cost_kind = 'free_to_apply'` on Remotive/Arbeitnow; Curated `icpc-asia-topi` finder URL, `daad-rise` `open_to_pakistan = 'no'`, `kaggle-comps` omitted when Kaggle keys exist; `skipped_missing_key` metadata on CLIST/Kaggle.

### Task 4: Sync Pipeline (`sync.ts`), Route (`/api/sync`), & Workflow (`sync.yml`)
- **Modify:** `src/lib/sync.ts`, `src/lib/opportunity-enrich.ts`, `src/app/api/sync/route.ts`, `.github/workflows/sync.yml`
- **Test:** `tests/sync.test.ts`
- Cross-source dedup (`canonical_key` + `raw_sources`), `source_hash` diffing, degrade guard (`< 20%` or `0`), `phase=fetch` / `phase=enrich` / `phase=refresh`, and separate `curl` steps in `sync.yml`.

### Task 5: Queries, Timing, & Card Trust Wiring
- **Modify:** `src/lib/queries.ts`, `src/lib/opportunity-facts.ts`, `src/components/dashboard/opportunity-card.tsx`
- **Test:** `tests/queries-and-facts.test.ts`
- `listCategory` DB-level sorting/pagination past 1,500; `free` filter uses `cost_kind = 'free_programme'`; `getTopMatches` / `refreshMatchesForUser` exclude `open_to_pakistan = 'no'`; `opportunityTiming` handles `deadline_state = 'check_source'` without `"Open now"`; `OpportunityCard` shows `source` and `Checked <relative>` from `last_seen_at`.

### Task 6: Verification & Code Review
- Add `"test": "node --test tests/*.test.ts"` to `package.json`.
- Run `npm test`, `npm run lint`, and `npm run build` in `.worktrees/epic-a-trust`.
- Perform `requesting-code-review` check against Epic A acceptance tests.
