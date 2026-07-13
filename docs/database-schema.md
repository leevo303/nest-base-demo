# Database schema

Status: **planning only — nothing implemented yet.** Table/column names here
are the working design; adjust during implementation but keep this file in
sync (the README deliverable needs "database schema explanation and design
decisions," so this file should become that explanation, not be discarded).

## ER diagram

```mermaid
erDiagram
    EXERCISES {
        uuid id PK
        varchar name UK "e.g. Barbell Bench Press"
        varchar muscleGroup "nullable, e.g. chest/back/legs"
        text_array aliases "optional alternate names"
        timestamptz createdAt
        timestamptz updatedAt
    }

    WORKOUT_ENTRIES {
        uuid id PK
        varchar userId "opaque param, NOT a FK (see note)"
        varchar exerciseName "free text, as submitted"
        date date "UTC workout date"
        timestamptz createdAt
    }

    WORKOUT_SETS {
        uuid id PK
        uuid entryId FK
        int reps "CHECK reps > 0"
        numeric weight "as submitted, CHECK weight > 0"
        varchar unit "e.g. kg, lb"
        numeric weightKg "normalized, computed at write time"
    }

    USERS {
        uuid id PK
        varchar userName
        varchar email
        varchar role
        varchar password
    }

    WORKOUT_ENTRIES ||--|{ WORKOUT_SETS : "has 1+ sets"
    EXERCISES        |o..o{ WORKOUT_ENTRIES : "soft-matched by name/alias, not a DB FK"
    USERS            }o..o{ WORKOUT_ENTRIES : "no relation — reused base's auth module, out of scope"
```

Legend: solid lines (`||--|{`) are real foreign keys enforced by the
database. Dotted lines (`|o..o{`) are application-level/logical links only —
no FK constraint exists for them, on purpose (see notes below each table).

## Tables

### `exercises`
Exercise catalog + muscle group mapping as **data**, not hardcoded logic
(explicit architecture requirement).

| column | type | notes |
|---|---|---|
| id | uuid PK | |
| name | varchar(255) | unique, e.g. "Barbell Bench Press" |
| muscleGroup | varchar(100) | e.g. "chest", "back", "legs" — nullable if unmapped |
| aliases | text[] | optional: alternate names for fuzzy/partial matching in history filter |
| createdAt / updatedAt | timestamptz | |

Seeded via a migration + seed script from a config file (e.g.
`exercises.seed.json`), not inserted by application code paths — keeps the
mapping "configurable" per the requirement.

`workout_entries.exerciseName` (see below) is stored as free text on the
entry itself (the assignment's request shape is `exerciseName` as a string,
not an `exerciseId`), with a best-effort lookup against `exercises.name` /
`aliases` for muscle-group filtering. This is a deliberate trade-off: strict
FK to `exercises` would force every logged exercise name to pre-exist in the
catalog, which the assignment's request shape doesn't imply. Document this
trade-off explicitly in the README ("what I'd change at scale": normalize to
a real FK once the client is expected to pick from a catalog rather than
free-type a name).

### `workout_entries`

| column | type | notes |
|---|---|---|
| id | uuid PK | |
| userId | varchar/uuid | no auth, passed as param — deliberately **not** a FK to this repo's existing `users` table (that table belongs to the reused base's auth module, out of scope for this assignment; `userId` here is just an opaque caller-supplied identifier, per the spec) |
| exerciseName | varchar(255) | as submitted; matched against `exercises` for muscle-group filtering |
| date | date | **UTC**, the workout date (not a timestamp — sets don't need per-set clock time per the spec) |
| createdAt | timestamptz | server-side audit timestamp, distinct from `date` |

### `workout_sets`

| column | type | notes |
|---|---|---|
| id | uuid PK | |
| entryId | uuid FK → workout_entries.id, `ON DELETE CASCADE` | |
| reps | int | `CHECK (reps > 0)` |
| weight | numeric(8,2) | **as originally submitted**, `CHECK (weight > 0)` |
| unit | varchar(10) | as submitted, e.g. 'kg', 'lb' |
| weightKg | numeric(8,2) | normalized value, computed at write time via the unit-conversion service — stored (not computed at read time) so every aggregation query is a plain indexed `MAX`/`SUM` over `weightKg`, not a per-row conversion at query time |

Why normalize-and-store instead of convert-on-read: PR/volume/1RM queries
run `MAX(weightKg)`, `SUM(reps * weightKg)` etc. across potentially tens of
thousands of rows. Storing the normalized value lets Postgres use a plain
index-backed aggregate; converting on every read would mean pulling
`(weight, unit)` for every row into the application layer to convert before
aggregating, which defeats index-only aggregation and doesn't scale to the
50k+ rows/user requirement.

Considered, and rejected, going further: also denormalizing `userId`/
`exerciseName`/`date` onto `workout_sets` (to avoid a join back to
`workout_entries` in PR queries) was prototyped and measured — see
"Performance verification" below. The join is measurably slower
(~35-108ms vs ~11-13ms at 165k seeded sets) but still comfortably within
"performs well," so the extra duplicated columns and migration weren't
judged worth it. Noted here as a lever, not applied.

### No `personal_records` table — PRs are computed on read, not cached

Deliberate decision, not an oversight. A PR (max weight / max volume / best
1RM) is derived from `workout_sets` via an aggregate query scoped by
`(userId, exerciseName[, date range])` — there is no table that stores
"the current PR" as a row.

Why not cache it in a dedicated table:
- The assignment requires **PR comparison across arbitrary time ranges**
  ("this month vs last month"). A cache table holding one "current best" row
  per `(userId, exerciseName)` only answers "PR of all time" — answering a
  time-scoped question would need range-bucketed cache rows (e.g. one row
  per user/exercise/month), which is materially more complexity for a
  take-home assignment than it's worth.
- The query is already narrow: it's scoped by `(userId, exerciseName)` via
  `idx_workout_entries_user_exercise`, so it operates over one user's
  history of *one* exercise, not their full 50k+ row history — an
  `ORDER BY ... LIMIT 1` is cheap enough at that scale (~35-108ms measured
  against 165k seeded sets, see "Performance verification" below) without
  caching needed to meet the stated performance bar.
- A cache table pushes complexity to the write path instead (check-and-update
  on every set logged, race conditions under concurrent writes, backfill if
  historical entries are edited/deleted) — worse trade-off than a slightly
  more expensive read, given writes are the more failure-prone side to keep
  correct.

If this needed to scale further (see "What changes at scale" below), the
next lever would be a periodically-refreshed **materialized view** per
`(userId, exerciseName)` — not a hand-maintained cache table — so
correctness is guaranteed by a `REFRESH MATERIALIZED VIEW` rather than
scattered update-on-write logic.

## Indexes

| index | on | serves |
|---|---|---|
| `idx_workout_entries_user_date` | `workout_entries (userId, date DESC, id DESC)` | history listing + cursor pagination (§8 in architecture.md) |
| `idx_workout_entries_user_exercise` | `workout_entries (userId, exerciseName)` | PR lookups, progress chart queries scoped to one exercise |
| `idx_workout_entries_exercise_trgm` | `workout_entries USING gin (exerciseName gin_trgm_ops)` | partial/fuzzy match filter in history (`pg_trgm` extension) — plain `LIKE '%x%'` can't use a B-tree index; trigram GIN index can |
| `idx_workout_sets_entry` | `workout_sets (entryId)` | join from entry → sets (also covered by the FK, but explicit for clarity) |
| *(implicit)* | `exercises (name)` UNIQUE constraint | Postgres backs a UNIQUE constraint with an index automatically — no separate `CREATE INDEX` needed; used for the muscle-group lookup join |

All PR/aggregation queries filter by `userId` first (high selectivity, every
query is scoped to one user), then `exerciseName`/`date` — index column
order matches this access pattern (`userId` leftmost in composite indexes).

## Performance verification

The assignment requires endpoints to "perform well with 50,000+ workout
entries per user." Verified by seeding 55,000 `workout_entries` (165,000
`workout_sets`, ~2-4 sets/entry) for one synthetic user directly via SQL
(`generate_series`, not through the API — the point is DB query
performance, not API throughput) against an isolated Postgres, then running
`EXPLAIN ANALYZE` on the actual queries each endpoint issues. One real
problem was found and fixed this way, and one was found and deliberately
left as documented, accepted behavior — neither would have surfaced from
build, lint, or the (necessarily small) e2e test fixtures:

1. **Cursor pagination wasn't actually O(1) per page — fixed.** The keyset
   condition was originally written as an OR-of-ANDs
   (`date < :d OR (date = :d AND id < :i)`, via TypeORM `Brackets`).
   Postgres could not push that into the composite index's scan condition —
   only the `userId` equality became an `Index Cond`; the date/id
   comparison became a post-scan `Filter`, so a "page 500" query had to
   walk and discard every row before it. Measured: **~19ms at a mid-depth
   cursor** vs ~1.7ms for page 1 — linear growth with depth, defeating the
   entire point of choosing cursor over offset pagination.
   Fixed by rewriting it as a Postgres row-value comparison,
   `(date, id) < (:cursorDate, :cursorId)`, which *does* get pushed into
   the `Index Cond`. Result: **~1.9ms regardless of page depth** — same
   history for a query 25,000 rows deep as for page 1. This fix has no
   downside (same query shape, correct syntax), so it was kept unconditionally.
2. **PR ranking queries do a full sequential scan of `workout_sets` —
   measured, considered, deliberately not fixed.** `userId`/`exerciseName`
   only exist on `workout_entries`, so ranking sets by weight/volume/1RM
   requires a join; at 165k sets, Postgres's planner chose a sequential
   scan of the whole table + hash join over ~3,700 individual index
   lookups (a reasonable cost-based choice, not a missing-index bug in the
   usual sense). Measured: **35-108ms** depending on the ranking
   expression. A fix was prototyped — denormalizing `userId`/
   `exerciseName`/`date` onto `workout_sets` (same pattern as the existing
   `weightKg` denormalization) plus a supporting index, which measured at
   **~11-13ms**, no sequential scan — but was reverted after review: 35ms
   (and even 108ms) is still comfortably within "performs well" for a
   single API call, and duplicating three more columns plus an extra
   migration wasn't judged worth ~25-95ms saved, which is imperceptible
   next to normal HTTP/network overhead. Kept as a documented lever for
   later, not applied — see the "Considered, and rejected" note on the
   `workout_sets` table above.

End-to-end HTTP timings against the 55k-row dataset (`curl -w
'%{time_total}'`, includes network/serialization, not just the SQL):
history endpoint ~127ms, personal-records endpoint ~100ms — both well
within what a client would perceive as instant, even before the cursor
fix's index depth was accounted for.

## Migration strategy

TypeORM migrations, one per logical schema change (not one big initial
migration) — mirrors the "iterative development" evaluation criterion for
the codebase overall. Seed data (exercise → muscle group mapping) ships as a
separate seed script run after migrations, not baked into a migration file,
so the mapping can be updated independently of schema changes.

## What changes at scale (for the README "trade-offs at scale" section)

- Partition `workout_entries`/`workout_sets` by `userId` hash or by `date`
  range once total rows go well past tens of millions across all users —
  not needed at 50k rows for a single user, but worth naming as the next
  lever.
- Move PR/aggregate queries to a read replica or a materialized view
  refreshed periodically if the insights/progress endpoints become
  read-heavy relative to writes.
- Revisit the free-text `exerciseName` trade-off — normalize to a strict FK
  once there's a real exercise-picker UI, to make muscle-group filtering
  exact instead of best-effort string matching.
