# Task checklist

Source of truth for "are we done." Check items off as implementation
progresses — don't let this drift from CLAUDE.md's scope statement.

## Core features

- [x] **1. Log a workout entry** — bulk logging, per-set unit + normalized
      kg stored, unit validation. `POST /workout-entries`.
- [x] **2. Get workout history** — filters (exercise name partial match,
      date range, muscle group), unit-converted response, cursor pagination.
      `GET /workout-entries`.
- [x] **3. Get personal records** — max weight, max volume, estimated 1RM
      (Epley), PR date, time-range comparison.
      `GET /workout-entries/personal-records`.
- [ ] ⏭️ **4. Progress chart data** — *optional per recruiter email.* Only
      attempt after 1–3 are done, tested, and documented.
- [ ] ⏭️ **5. Workout summary & insights** — *optional per recruiter email.*
      Only attempt after 1–3 (and ideally 4) are done. If time runs out,
      the plugin *design* (architecture.md §5) discussed in the README/video
      still addresses the grading criterion about extensibility even without
      a full implementation — say so explicitly rather than leaving it
      unmentioned.

## Edge cases & error handling (apply to whatever features are built)

- [x] Invalid/unsupported weight unit → structured 400 (`messageCode:
      UNSUPPORTED_UNIT`), verified e2e for both log and history/PR endpoints
- [x] Missing/malformed fields (null date, negative weight/reps, empty sets)
      → structured 400 with field-level `messageErrors` (including nested
      `entries[0].sets[0].weight`-style paths — required a real fix to the
      shared exception filter, see AI_WORKFLOW.md)
- [x] Empty-result date ranges → 200 + empty array + message, not an error
      (history endpoint; extended the same principle to PR's "no data at
      all" case too)
- [ ] Single-data-point exercise → explicit "insufficient data" signal —
      **N/A, feature 4 (progress chart) not built** (optional, skipped per
      scope)
- [x] Timezone strategy documented in README (also in docs/architecture.md §8)
- [x] Concurrent writes handled (bulk insert is one `@Transactional()`
      block; verified e2e that a bad unit anywhere in a batch rolls back
      the whole batch, not just that entry)
- [x] Performance sanity-checked against a 50k-row seed for one user — done
      (55k entries / 165k sets seeded, `EXPLAIN ANALYZE`'d). Found two real
      issues this way: cursor pagination wasn't actually O(1) per page —
      **fixed** (row-value comparison, ~1.9ms regardless of depth); PR
      ranking queries do a full sequential scan of `workout_sets` (35-108ms)
      — **measured, a denormalization fix was prototyped (~11-13ms), and
      deliberately rejected** as not worth the added schema complexity for
      that gain (35-108ms already "performs well"). See
      docs/database-schema.md "Performance verification" and
      AI_WORKFLOW.md's rejected-suggestion example.

## Architecture & extensibility

- [x] New weight unit addable via one new file + one registration line —
      not yet *demonstrated* by actually adding `stone`; the design
      (`core/units/weight-units.registry.ts`) makes it a one-line change,
      explain/optionally demo in the video
- [x] Exercise → muscle group mapping is seeded data
      (`modules/exercises/seed/exercises.seed.json`), not hardcoded logic
- [ ] Insights (if built) use the plugin/strategy pattern — **not built**
      (feature 5, optional, skipped per scope); design is documented in
      docs/architecture.md §6 for the video walkthrough

## Deliverables

- [x] GitHub repo with iterative, meaningful commit history (not one giant
      commit) — one commit per logical phase throughout; note in
      AI_WORKFLOW.md / CLAUDE.md that early repo history includes a git
      history incident (external tool wiped it once) — accepted and
      rebuilt forward from that point, doesn't affect this assignment's
      own commit history quality
- [x] `README.md`:
  - [x] Architecture overview (diagram — mermaid sequence diagram; full ER
        diagram lives in docs/database-schema.md, linked from README)
  - [x] Setup instructions — verified working end-to-end via
        `docker compose up` (a real bug was found and fixed doing this —
        see AI_WORKFLOW.md)
  - [x] API documentation (endpoints, request/response, error codes) —
        summarized in README, full detail in docs/api-design.md
  - [x] Database schema explanation and design decisions — summarized in
        README, full detail in docs/database-schema.md
  - [x] Trade-offs and "what I'd change at scale"
- [x] `AI_WORKFLOW.md` — filled in incrementally, not reconstructed after
      the fact
- [ ] Video walkthrough (English, 15–20 min):
  - [ ] Architecture decisions and why
  - [ ] Live demo of all implemented APIs, including edge cases/errors
  - [ ] Walk through the insights endpoint / plugin design (build it or
        explain the design — see note above)
  - [ ] Walk through `AI_WORKFLOW.md`
  - [ ] Pick one piece of AI-generated code, explain it line-by-line
  - [ ] Answer: "what would you change if this served 10,000 concurrent
        coaches?" (have a real answer ready — connection pooling, read
        replicas, caching PR/insight queries, rate limiting, horizontal
        scaling of the stateless API layer, moving heavy aggregation to a
        background job / materialized view refreshed periodically)

## Process reminders (not gradeable, but easy to forget)

- [ ] Reply-all with a time estimate **before** starting work (per the
      recruiter email) — this is the candidate's action, Claude should just
      remind if it looks skipped.
- [ ] Keep the assignment content confidential outside this local repo (see
      CLAUDE.md).
