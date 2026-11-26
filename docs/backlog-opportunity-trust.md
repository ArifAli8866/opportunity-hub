# Ordered Implementation Backlog — Phase 3 (Sofia, Product Owner)

Amelia can ship **Epic A** end-to-end without waiting for Epic B or Epic C.

## Epic A — Freshness & Honesty (Ship First)
1. **A1 — Schema & Types:** Add `supabase/migrations/0007_opportunity_trust.sql` (`source_hash`, `last_seen_at`, `cost_kind`, `deadline_state`, `canonical_key`, `enrichment_source`, `open_to_pakistan`, `raw_sources`) + update `src/lib/types.ts`.
2. **A2 — Deterministic Field Helpers & Tests (TDD):** Add `computeSourceHash`, `computeCanonicalKey`, `deriveCostKind`, `deriveDeadlineState`, `deriveOpenToPakistan`, and fetcher-wins merge helper; write unit tests first.
3. **A3 — Fetcher Fixes:**
   - `gdg.ts`: Time-budget checkpointing so partial results return instead of timing out at 200s.
   - `sources/index.ts`: `fetchArbeitnow(4)`.
   - `curated.ts`: Remove `kaggle-comps` when Kaggle key is configured; update `icpc-asia-topi` URL to `https://icpc.global/regionals/finder` with unverified-year note; mark `daad-rise` `open_to_pakistan = 'no'`; set `deadline_state = 'check_source'` on undated curated items.
   - `remotive.ts` / `arbeitnow.ts`: Set `cost_kind = 'free_to_apply'`.
   - `contests.ts`: Emit structured skip reason in sync result when CLIST/Kaggle keys are missing.
4. **A4 — `sync.ts` Diff, Dedup, Degrade Guard & Split Phases:**
   - Cross-source dedup by `canonical_key`.
   - Field-diff update on `source_hash` change; heartbeat-only (`last_seen_at`) when unchanged.
   - Degrade guard (`0` or `< 20%` of last good count skips pruning).
   - Split `/api/sync` into `phase=fetch`, `phase=enrich`, `phase=refresh` + update `.github/workflows/sync.yml`.
5. **A5 — Query & Timing Honesty:**
   - `queries.ts`: `free` filter uses `cost_kind = 'free_programme'`; `listCategory` paginates/sorts in DB without 1,500-row drop; `getTopMatches` / `refreshMatchesForUser` exclude `open_to_pakistan = 'no'`.
   - `opportunity-facts.ts`: Respect `deadline_state` (`check_source` never renders `"Open now"`).
   - Minimal card wiring for `last_seen_at` ("Checked …") and `cost_kind` if needed for Epic A DoD, or full polish in Epic C.
6. **A6 — Epic A Verification & Code Review:** Run full `npm test` + `npm run build` + `requesting-code-review`.

## Epic B — Pakistan-Relevant Coverage (After Epic A Review)
1. **B1:** Remotive category filters + MS Learn role/limit expansion + contract tests.
2. **B2:** Verify `robots.txt`/ToS and add Himalayas, Jobicy, Remote OK (each with contract test fixtures).
3. **B3:** Harden Unstop false-friend tests, Codeforces/CLIST "Typical languages" label, Devpost/MLH guards, `pakistan.ts` Hyderabad rule.

## Epic C — Card & Details Presentation (After Epic B Review)
1. **C1:** `OpportunityCard` trust line (source, `Checked <relative>`, `cost_kind`, max 3 highlights, `deadline_state`).
2. **C2:** `InsightSheet` ("What we could not verify", `rule_fallback` honest copy, omit empty sections).
3. **C3:** Category `EmptyState` naming feeding sources + map button guard verification.
