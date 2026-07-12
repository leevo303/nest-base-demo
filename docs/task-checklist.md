# Task checklist

Source of truth for "are we done." Check items off as implementation
progresses — don't let this drift from CLAUDE.md's scope statement.

## Core features

- [ ] **1. Log a workout entry** — bulk logging, per-set unit + normalized
      kg stored, unit validation
- [ ] **2. Get workout history** — filters (exercise name partial match,
      date range, muscle group), unit-converted response, cursor pagination
- [ ] **3. Get personal records** — max weight, max volume, estimated 1RM
      (Epley), PR date, time-range comparison
- [ ] ⏭️ **4. Progress chart data** — *optional per recruiter email.* Only
      attempt after 1–3 are done, tested, and documented.
- [ ] ⏭️ **5. Workout summary & insights** — *optional per recruiter email.*
      Only attempt after 1–3 (and ideally 4) are done. If time runs out,
      the plugin *design* (architecture.md §5) discussed in the README/video
      still addresses the grading criterion about extensibility even without
      a full implementation — say so explicitly rather than leaving it
      unmentioned.

## Edge cases & error handling (apply to whatever features are built)

- [ ] Invalid/unsupported weight unit → structured 400
- [ ] Missing/malformed fields (null date, negative weight/reps, empty sets)
      → structured 400 with field-level errors
- [ ] Empty-result date ranges → 200 + empty array + message, not an error
- [ ] Single-data-point exercise → explicit "insufficient data" signal, not
      a fabricated trend or a crash
- [ ] Timezone strategy documented in README
- [ ] Concurrent writes handled (transactional bulk insert; documented
      reasoning for why this isn't a lost-update problem)
- [ ] Performance sanity-checked against a 50k-row seed for one user
      (at minimum: `EXPLAIN ANALYZE` the history and PR queries once seeded)

## Architecture & extensibility

- [ ] New weight unit addable via one new file + one registration line
      (prove it: actually add `stone` as a demonstration, or explain how in
      the README if time-constrained)
- [ ] Exercise → muscle group mapping is seeded data, not hardcoded logic
- [ ] Insights (if built) use the plugin/strategy pattern — new insight =
      new class + one registration line

## Deliverables

- [ ] GitHub repo with iterative, meaningful commit history (not one giant
      commit) — commit as you go, per CLAUDE.md
- [ ] `README.md`:
  - [ ] Architecture overview (diagram — reuse/adapt the mermaid diagram
        from docs/architecture.md)
  - [ ] Setup instructions — must work via `docker compose up`
  - [ ] API documentation (endpoints, request/response, error codes) —
        derived from docs/api-design.md, kept in sync
  - [ ] Database schema explanation and design decisions — derived from
        docs/database-schema.md
  - [ ] Trade-offs and "what I'd change at scale"
- [ ] `AI_WORKFLOW.md` — filled in incrementally (see that file's template)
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
