# Database schema

Status: **planning only — nothing implemented yet.** Table/column names here
are the working design; adjust during implementation but keep this file in
sync (the README deliverable needs "database schema explanation and design
decisions," so this file should become that explanation, not be discarded).

## Tables

### `exercises`
Exercise catalog + muscle group mapping as **data**, not hardcoded logic
(explicit architecture requirement).

| column | type | notes |
|---|---|---|
| id | uuid PK | |
| name | varchar(255) | unique, e.g. "Barbell Bench Press" |
| muscle_group | varchar(100) | e.g. "chest", "back", "legs" — nullable if unmapped |
| aliases | text[] | optional: alternate names for fuzzy/partial matching in history filter |
| created_at / updated_at | timestamptz | |

Seeded via a migration + seed script from a config file (e.g.
`exercises.seed.json`), not inserted by application code paths — keeps the
mapping "configurable" per the requirement.

`workout_entries.exercise_name` (see below) is stored as free text on the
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
| user_id | varchar/uuid | no auth, passed as param — deliberately **not** a FK to this repo's existing `users` table (that table belongs to the reused base's auth module, out of scope for this assignment; `userId` here is just an opaque caller-supplied identifier, per the spec) |
| exercise_name | varchar(255) | as submitted; matched against `exercises` for muscle-group filtering |
| date | date | **UTC**, the workout date (not a timestamp — sets don't need per-set clock time per the spec) |
| created_at | timestamptz | server-side audit timestamp, distinct from `date` |

### `workout_sets`

| column | type | notes |
|---|---|---|
| id | uuid PK | |
| entry_id | uuid FK → workout_entries.id, `ON DELETE CASCADE` | |
| reps | int | `CHECK (reps > 0)` |
| weight | numeric(8,2) | **as originally submitted**, `CHECK (weight > 0)` |
| unit | varchar(10) | as submitted, e.g. 'kg', 'lb' |
| weight_kg | numeric(8,2) | normalized value, computed at write time via the unit-conversion service — stored (not computed at read time) so every aggregation query is a plain indexed `MAX`/`SUM` over `weight_kg`, not a per-row conversion at query time |

Why normalize-and-store instead of convert-on-read: PR/volume/1RM queries
run `MAX(weight_kg)`, `SUM(reps * weight_kg)` etc. across potentially tens of
thousands of rows. Storing the normalized value lets Postgres use a plain
index-backed aggregate; converting on every read would mean pulling
`(weight, unit)` for every row into the application layer to convert before
aggregating, which defeats index-only aggregation and doesn't scale to the
50k+ rows/user requirement.

## Indexes

| index | on | serves |
|---|---|---|
| `idx_workout_entries_user_date` | `workout_entries (user_id, date DESC, id DESC)` | history listing + cursor pagination (§8 in architecture.md) |
| `idx_workout_entries_user_exercise` | `workout_entries (user_id, exercise_name)` | PR lookups, progress chart queries scoped to one exercise |
| `idx_workout_entries_exercise_trgm` | `workout_entries USING gin (exercise_name gin_trgm_ops)` | partial/fuzzy match filter in history (`pg_trgm` extension) — plain `LIKE '%x%'` can't use a B-tree index; trigram GIN index can |
| `idx_workout_sets_entry` | `workout_sets (entry_id)` | join from entry → sets (also covered by the FK, but explicit for clarity) |
| *(implicit)* | `exercises (name)` UNIQUE constraint | Postgres backs a UNIQUE constraint with an index automatically — no separate `CREATE INDEX` needed; used for the muscle-group lookup join |

All PR/aggregation queries filter by `user_id` first (high selectivity, every
query is scoped to one user), then `exercise_name`/`date` — index column
order matches this access pattern (`user_id` leftmost in composite indexes).

## Migration strategy

TypeORM migrations, one per logical schema change (not one big initial
migration) — mirrors the "iterative development" evaluation criterion for
the codebase overall. Seed data (exercise → muscle group mapping) ships as a
separate seed script run after migrations, not baked into a migration file,
so the mapping can be updated independently of schema changes.

## What changes at scale (for the README "trade-offs at scale" section)

- Partition `workout_entries`/`workout_sets` by `user_id` hash or by `date`
  range once total rows go well past tens of millions across all users —
  not needed at 50k rows for a single user, but worth naming as the next
  lever.
- Move PR/aggregate queries to a read replica or a materialized view
  refreshed periodically if the insights/progress endpoints become
  read-heavy relative to writes.
- Revisit the free-text `exercise_name` trade-off — normalize to a strict FK
  once there's a real exercise-picker UI, to make muscle-group filtering
  exact instead of best-effort string matching.
