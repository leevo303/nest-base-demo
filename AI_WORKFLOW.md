# AI Workflow Log

This file is a **required deliverable**. Fill it in incrementally as work
happens — do not reconstruct it from memory at the end. Each session that
produces meaningful AI-assisted work should add an entry below.

## Tools used

| Tool | Used for |
|---|---|
| Claude Code (terminal/IDE-integrated agent, this session) | Architecture planning and all `docs/*.md`, `CLAUDE.md` rules file, entity/migration/DTO/service/controller scaffolding, unit tests, debugging test failures, doc upkeep as code diverged from the original plan. |

## Prompting strategy

- **Full context up front, not drip-fed.** Before any code was written, the
  assignment was translated into a `CLAUDE.md` (auto-loaded every session)
  plus a `docs/` folder (architecture, database schema, API design, flows,
  task checklist). `CLAUDE.md` has a "mandatory pre-work checklist"
  requiring those docs be (re-)read before any implementation prompt — this
  means later prompts in the session could be short ("implement the
  bulk-log endpoint") without re-explaining requirements each time, because
  the persistent files carried the context instead of the prompt text.
- **Planning and implementation were deliberately separate phases.** The
  first several prompts explicitly forbade writing code until the design
  was reviewed and corrected through several rounds of questions (e.g.
  "does the unit-conversion design actually satisfy 'minimal code
  change'?", "does the insights design actually satisfy 'no modification
  to existing code'?") — each question caused a real design revision
  *before* any of that design became code, which is cheaper than fixing it
  after.
- **Verification, not blind acceptance.** Every implementation phase runs
  `npm run build` + `npm run lint` + the new unit tests before being
  considered done; failures are read and fixed, not re-prompted-and-hoped
  away. See the two correction examples below, both caught by actually
  running the tests, not by inspection.

## Examples where AI output was wrong or suboptimal (need ≥ 2)

### Example 1 — wrong assumption about the Epley formula baked into a test
- **What was asked:** write unit tests for `estimateOneRepMax` (Epley
  1RM formula) before/alongside the implementation.
- **What AI produced:** a test asserting
  `estimateOneRepMax(100, 1) === 100` ("no extrapolation at 1 rep").
- **What was wrong:** that's true for the *Brzycki* formula, not Epley.
  The assignment specifies Epley (`weight * (1 + reps/30)`), which at
  `reps=1` gives `100 * 31/30 = 103.33`, not `100`. The test encoded a
  false belief about the math, not a bug in the (correctly-implemented)
  function — running the test caught the mismatch immediately.
- **How it was corrected:** fixed the test's expected value to `103.33`
  and added a comment explaining *why* Epley doesn't collapse to the raw
  weight at 1 rep, so a future reader doesn't reintroduce the same wrong
  assumption.

### Example 2 — test asserted an invariant that doesn't survive rounding
- **What was asked:** same test file, a property-style test that doubling
  the weight should double the estimated 1RM for a fixed rep count.
- **What AI produced:**
  `expect(estimateOneRepMax(200, 5)).toBe(estimateOneRepMax(100, 5) * 2)`.
- **What was wrong:** `estimateOneRepMax` rounds to 2 decimal places
  *inside* the function, independently per call.
  `estimateOneRepMax(100,5)=116.67`, so `*2=233.34`, but
  `estimateOneRepMax(200,5)` computes and rounds `233.333...` to `233.33`
  — off by 0.01 from the "doubled" value. Exact equality was the wrong
  assertion for a function that rounds before returning; this is expected
  floating-point/rounding behavior, not a defect.
- **How it was corrected:** changed the assertion to `toBeCloseTo(...,
  1)` (1 decimal place of tolerance) and added a comment explaining the
  rounding reason, instead of either (a) leaving a flaky-looking test or
  (b) "fixing" it by changing the implementation's rounding behavior to
  chase the test, which would have been fixing the wrong thing.

## Example where an AI suggestion was rejected (need ≥ 1)

### Example 1

- **What AI suggested:** when asked to plan this assignment, AI created
  the planning docs in a **new, separate directory**
  (`~/Workspace/SourceCode/FL/everfit-workout-api`), and when explicitly
  asked to choose a location, recommended that same new-directory option
  as the default ("Recommended" in the choice presented to the user).
- **Why it was rejected:** the user said no and asked for the docs/code to
  live inside the existing `nest-base` repo instead — reusing its
  already-cleaned-up NestJS base (auth/user modules, guards, base
  controller/service, exception filter, response envelope, Docker/ESLint
  tooling) rather than starting from an empty repo. AI's "clean separate
  project" instinct optimized for conceptual tidiness (unrelated business
  domain, don't mix with a kindergarten-app repo) over the practical win
  of not re-deriving a whole NestJS scaffold from scratch under a
  time-boxed take-home assignment.
- **What was done instead:** moved all planning docs into `nest-base`,
  added an explicit "Repo repurposing note" to `CLAUDE.md` documenting the
  decision and its consequences (no JWT auth gate on the new endpoints,
  `userId` decoupled from the existing `users` table, etc.), so the reuse
  is a stated design decision rather than an unexplained oddity a reviewer
  would have to guess at.

### Example 2

- **What AI suggested:** during the 50k-row load test (see Notes below),
  AI found that personal-records ranking queries do a full sequential scan
  of `workout_sets` (35-108ms) because `userId`/`exerciseName` only live on
  `workout_entries`, requiring a join. AI's fix: denormalize `userId`,
  `exerciseName`, and `date` directly onto `workout_sets` (new migration
  adding 3 columns + backfill + a new supporting index, plus matching
  entity and service changes to write and query the duplicated columns),
  which measured at ~11-13ms — a real, verified improvement.
- **Why it was rejected:** presented with the change before committing,
  the user asked "what happens without these 3 columns?" AI gave the
  honest answer: the join-based query still completes in 35-108ms, which
  is well within "performs well" for a single API call — the saved
  25-95ms is imperceptible next to normal HTTP/network overhead. The user
  then judged the trade-off explicitly: duplicating three columns across
  every set row, plus an extra migration and index to keep in sync, was
  more schema complexity than the measured gain justified. This is a case
  where the AI's fix was *technically correct and measurably faster* but
  still the wrong call — optimizing a query that was never actually slow
  enough to matter.
- **What was done instead:** the migration, entity columns, and service
  query changes were fully reverted back to the join-based approach; only
  the unrelated cursor-pagination fix (which had no such trade-off — see
  Notes below) was kept. `docs/database-schema.md`'s "Performance
  verification" section and the `workout_sets` table description were
  updated to record the prototype-and-reject decision explicitly, so a
  future reader sees it as a considered lever, not a missed optimization.

## Notes

Two more real bugs worth recording (beyond the required minimum above),
both found only by actually running the endpoints against a live Postgres,
not by build/lint/inspection — the recurring pattern across this whole
project is that AI-generated code that type-checks and lints cleanly still
needs to be *executed* to catch this class of bug:

- **Exception filter dropped nested validation errors.** Feature 1's bulk
  endpoint uses `@ValidateNested({ each: true })` for `entries[].sets[]`.
  The pre-existing (reused, not written this session) global exception
  filter only read `ValidationError.constraints` at the top level; nested
  violations live under `.children` and were silently discarded, so a 400
  for an empty `sets` array came back with `messageErrors: {}` — technically
  correct status code, useless body. Fixed by recursively flattening the
  `ValidationError` tree in the shared filter (not a one-off patch on this
  endpoint), so any future nested DTO gets this for free.
- **Raw SQL query returned a timezone-shifted date.** Feature 3's PR
  ranking queries use `getRawOne()` (deliberately, to avoid a TypeORM
  pagination pitfall elsewhere — see docs/architecture.md). Raw queries
  bypass TypeORM's entity-level column-type conversion, so a Postgres
  `date` column came back as a JS `Date` object instead of a string, and
  serialized as `"2026-05-19T17:00:00.000Z"` instead of `"2026-05-20"` —
  an off-by-one-day bug hiding inside a correctly-typed response. Fixed
  with an explicit `CAST(entry.date AS text)` in the SQL.
- **Two performance issues invisible below 50k rows, found by the
  assignment's own 50k-row load-test requirement.** Both queries were
  functionally correct — every unit and e2e test passed — and both were
  quietly slow at scale: (a) cursor pagination's keyset condition was
  written as an OR-of-ANDs (`date < :d OR (date = :d AND id < :i)`), which
  Postgres can't push into an index scan the way it can a row-value
  comparison (`(date, id) < (:d, :i)`) — the OR form degraded from ~1.7ms
  to ~19ms the deeper you paginated, exactly the O(depth) behavior cursor
  pagination is supposed to avoid — this one was a straightforward fix
  with no downside, applied unconditionally; (b) personal-records ranking
  queries joined `workout_sets` to `workout_entries` to filter by
  `userId`/`exerciseName`, and at 165k seeded sets Postgres chose a full
  sequential scan over the join rather than per-row index lookups —
  35-108ms. Neither is a bug a correctness test would ever catch (both
  return the right *answer*, just slowly); both were only visible by
  seeding realistic volume and running `EXPLAIN ANALYZE`. See the second
  rejected-suggestion example above for what happened with (b) — full
  detail in docs/database-schema.md "Performance verification".

All bugs above share a shape: the AI-written code was internally consistent
and passed type-checking, but made an incorrect assumption about a
framework's behavior at a boundary (validation-error shape, raw-query type
coercion, query-planner index usage) that only running the real
request/response cycle — and, for the last two, running it at the stated
scale — exposed. This is the
concrete argument for why "verify end-to-end" was a fixed step in every
phase (see CLAUDE.md's "before marking any endpoint done" rule) rather than
trusting build+lint+unit-tests alone.
