# Workout Logging API

A NestJS + PostgreSQL API for coaches to log client workout metrics and
track progress over time. Built on top of an existing NestJS base (auth,
user module, guards, response envelope, exception handling) — see
"Repo repurposing" below for why.

**Scope**: Core Features 1–3 (log workout, workout history, personal
records) are implemented per the assignment. Features 4 (progress chart)
and 5 (insights) were explicitly marked optional by the recruiter and were
not built — see `docs/architecture.md` §5–§6 for the extensibility designs
they'd use (muscle-group mapping, insights plugin pattern), which are
implemented and demonstrated even though 4/5 themselves are not.

## Architecture

- **NestJS** (TypeScript), the assignment's recommended stack.
- **PostgreSQL** via TypeORM. Chosen over MongoDB because the domain is
  relational (entry → sets, 1:N) and read-heavy on aggregations (PRs,
  volume) that Postgres's indexes and `ORDER BY ... LIMIT 1` handle better
  than an application-side reduce. Full justification:
  `docs/database-schema.md` §"Database choice".
- **Repo repurposing**: this repo started as a kindergarten-management
  backend, cleaned into a generic NestJS base. That base's infrastructure
  (`BaseController`/`BaseService`, the response envelope, exception filter,
  pagination helper, health check, Docker/ESLint tooling, `user`/`auth`
  modules) is reused here rather than starting a new repo. The new
  workout endpoints do **not** use the existing JWT auth
  (`@Auth()`/`AuthenticateUser`) — the assignment is explicit that no
  authentication is required and `userId` is passed as a parameter. The
  `auth`/`user` modules stay in the codebase (they demonstrate the reused
  layering) but aren't part of this assignment's endpoints or grading
  surface.

### Module layout

```
src/
  modules/
    workout-entries/    # Feature 1 (POST) & 2 (GET) — log + history
    personal-records/   # Feature 3 — PR calculation
    exercises/           # exercise catalog + muscle-group mapping (seeded data)
    user/ auth/           # pre-existing base infrastructure, reused as-is
    health/                # GET /api/health
  core/
    units/                 # unit conversion — conversion-factor registry
    calculations/          # 1RM (Epley) + volume, pure functions
    controllers/ services/ filters/ types/ ...   # pre-existing base infra
```

### Extensibility (the three points the assignment explicitly grades)

1. **Adding a weight unit** (e.g. `stone`) is one line in
   `core/units/weight-units.registry.ts` — no new class, no new file, no
   touching validation/storage/response code. Full reasoning for why this
   is a plain conversion-factor table rather than a class-per-unit
   strategy pattern: `docs/architecture.md` §4.
2. **Exercise → muscle group mapping** lives entirely in the `exercises`
   table, populated by `npm run seed:exercises` from
   `modules/exercises/seed/exercises.seed.json`. No `.ts` file maps an
   exercise name to a muscle group. `docs/architecture.md` §5.
3. **Insights plugin pattern** (feature 5, not built): designed as a
   `InsightStrategy` interface + a NestJS multi-provider array, so adding
   an insight is one new class + one registration line, with zero changes
   to existing strategies or the endpoint's response contract. Full design
   with code sketch: `docs/architecture.md` §6.

### Request flow (bulk log)

```mermaid
sequenceDiagram
    participant Client
    participant Controller as WorkoutEntriesController
    participant Service as WorkoutEntriesService
    participant Units as UnitConversionService
    participant DB as Postgres

    Client->>Controller: POST /workout-entries (bulk: N exercises)
    Controller->>Controller: validate DTO (class-validator)
    Controller->>Service: createBulk(userId, entries[])
    Service->>Units: toKg(set.unit, set.weight) — for every set, up front
    Note over Service: any unsupported unit throws here, before any DB write
    Service->>DB: BEGIN (@Transactional)
    Service->>DB: INSERT entries + sets
    Service->>DB: COMMIT
    DB-->>Service: created rows
    Service-->>Controller: entries (original + normalized units)
    Controller-->>Client: 201 Created
```

## Setup

### Option A — Docker (recommended, matches the deliverable requirement)

```bash
cp .env.example .env
# edit .env: set JWT_SECRET (see the comment in the file for how to
# generate one). Defaults are otherwise fine for local use.

docker compose up -d
docker compose exec app npm run typeorm:run-migrations
docker compose exec app npm run seed:exercises
```

The API is now at `http://localhost:3000/api`. Swagger docs at
`http://localhost:3000/api-docs` (when `API_DOC_STATUS=public`, the
`.env.example` default).

```bash
curl http://localhost:3000/api/health
# {"status":"ok","info":{"database":{"status":"up"}},...}
```

Migrations/seed aren't run automatically on container start (deliberate —
keeps `docker compose up` fast to iterate on and makes the seed step
explicit/idempotent-safe to re-run); running them once after the first
`up` is enough, the data persists in the `db-data` named volume across
restarts.

### Option B — Local Node, Docker only for Postgres

```bash
cp .env.example .env   # edit JWT_SECRET as above
npm install
docker compose up -d database
npm run typeorm:run-migrations
npm run seed:exercises
npm run start:dev
```

### First login / seeded data

The initial migration seeds a `root` account in the pre-existing `users`
table (unrelated to the workout endpoints, which take `userId` as a plain
parameter — see "Repo repurposing" above). Its password comes from
`SEED_ADMIN_PASSWORD` if set in `.env`, otherwise a random one is
generated and printed once to the migration log.

`npm run seed:exercises` seeds 17 common exercises across 6 muscle groups
(chest/back/legs/shoulders/arms/core) — see
`src/modules/exercises/seed/exercises.seed.json`. Edit that file and
re-run the script to change the mapping; it's an idempotent upsert by
exercise name.

## API documentation

Full request/response shapes, validation rules, and the shared error
format: **`docs/api-design.md`**. Interactive Swagger UI at `/api-docs`
once the app is running. Summary:

| Method & path | Feature |
|---|---|
| `POST /api/workout-entries` | 1 — bulk-log workout entries |
| `GET /api/workout-entries` | 2 — history (filters, cursor pagination) |
| `GET /api/workout-entries/personal-records` | 3 — PRs + comparison |
| `GET /api/health` | liveness + DB check |

All error responses share one shape (built by the existing global
exception filter, not invented per-endpoint):

```json
{
  "success": false,
  "statusCode": 400,
  "messageCode": "UNSUPPORTED_UNIT",
  "message": "Unsupported weight unit \"stone\". Supported units: kg, lb.",
  "messageErrors": { "entries[0].sets[0].weight": "isPositive" },
  "data": null
}
```

`messageErrors` (DTO validation failures) supports arbitrarily nested
paths like `entries[0].sets[0].weight` — required a fix to the shared
exception filter, since class-validator nests violations for
`@ValidateNested()` arrays; see `AI_WORKFLOW.md`.

## Database schema & design decisions

Full schema, ER diagram, and indexing strategy: **`docs/database-schema.md`**.
Key decisions:

- `workout_sets` stores both the originally-submitted `(weight, unit)`
  *and* the normalized `weightKg` — computed once at write time, so every
  PR/volume/history aggregation runs a plain indexed query over `weightKg`
  instead of converting units on every read.
- No `personal_records` table — PRs are computed on read via
  `ORDER BY <metric> DESC LIMIT 1` queries scoped by `(userId,
  exerciseName)`, not cached. Reasoning (arbitrary time-range comparison
  requirements don't fit a single-row cache; the query is already narrow
  and index-backed): `docs/database-schema.md` §"No personal_records table".
- `exerciseName` on `workout_entries` is free text (matches the
  assignment's request shape), not a FK to `exercises` — the muscle-group
  filter does a best-effort name/alias match instead of requiring every
  logged name to pre-exist in a catalog.
- Indexes: `(userId, date DESC, id DESC)` for cursor-paginated history,
  `(userId, exerciseName)` for PR/history lookups, a trigram GIN index on
  `exerciseName` for the partial-match filter (`pg_trgm` extension).

## Timezone strategy

All dates stored and compared in UTC (`docs/architecture.md` §8). Trade-off,
stated explicitly per the assignment's requirement: a set logged near
midnight in a UTC-behind timezone can land on a different UTC calendar date
than the user's local calendar day, which affects "which day" a set counts
toward in history filtering. Accepted for this scope — the client is
responsible for local-day boundaries; the API doesn't guess a timezone
server-side.

## Concurrency

Two requests logging the same user/exercise at the same time are not a
lost-update problem — each creates independent new rows, not an update to
a shared one. What's actually protected: a single bulk-log request's
entries+sets are written in one `@Transactional()` block, so a bad unit
anywhere in the batch rolls back the whole batch (verified in
`test/workout-entries.e2e-spec.ts`), not just that one entry.

## Performance at 50k+ rows

Verified, not just assumed: seeded 55,000 `workout_entries` / 165,000
`workout_sets` for one user and ran `EXPLAIN ANALYZE` on the real queries.
Found two real issues this way — both functionally correct (every test
passed) but slow at this volume, neither visible below it:

- **Cursor pagination wasn't actually O(1) per page — fixed.** A keyset
  condition that looked equivalent to a row-value comparison wasn't
  getting pushed into the index scan, so deep pages degraded to ~19ms.
  Rewritten as `(date, id) < (:cursorDate, :cursorId)`, which Postgres
  *does* push into the index condition: **~1.9ms regardless of page
  depth.** No downside to this fix, so it was applied unconditionally.
- **Personal-records ranking does a full sequential scan of
  `workout_sets` — measured, considered, deliberately not fixed.**
  `userId`/`exerciseName` only live on `workout_entries`, so ranking by
  weight/volume/1RM requires a join; at 165k sets Postgres chooses a
  sequential scan over per-row index lookups (**35-108ms**). A fix was
  prototyped — denormalizing `userId`/`exerciseName`/`date` onto
  `workout_sets` — and measured at ~11-13ms, but was rejected: 35-108ms is
  still comfortably within "performs well" for a single API call, and
  three duplicated columns plus an extra migration wasn't judged worth
  the (imperceptible-next-to-HTTP-overhead) gain. See `AI_WORKFLOW.md`
  for the full "suggested and rejected" writeup.

Full query-plan detail: `docs/database-schema.md` §"Performance
verification". End-to-end over HTTP (includes network/serialization):
history ~127ms, personal-records ~100ms.

## Trade-offs & what I'd change at scale

- **Partition `workout_entries`/`workout_sets`** by `userId` hash or date
  range once total rows go well past tens of millions across all users —
  not needed at the assignment's 50k-rows-for-one-user scale, but the
  next lever.
- **Materialized view for PRs** if the read pattern becomes heavy relative
  to writes — the current `ORDER BY ... LIMIT 1` design is deliberately
  simple (see database-schema.md) and would need to change here first,
  not by adding a hand-maintained cache table.
- **Normalize `exerciseName` to a real FK** once there's an exercise-picker
  UI (client selects from a catalog) instead of free-typing a name — makes
  muscle-group filtering exact instead of best-effort string matching.
- **10,000 concurrent coaches**: the API layer is stateless (no in-memory
  session state), so it scales horizontally behind a load balancer without
  changes. The bottleneck would be Postgres — connection pooling (e.g.
  PgBouncer) to avoid exhausting `max_connections`, a read replica for
  history/PR queries (writes stay on the primary), and moving anything
  insight/summary-shaped (feature 5, if built later) to a background job
  or periodically-refreshed materialized view rather than computing it
  inline on every request. Rate limiting is already in place globally
  (`ThrottlerModule`, reused from the base) as a first line of defense
  against abusive request patterns.

## Testing

```bash
npm run test        # unit tests — calculations (1RM, volume), unit conversion
npm run test:e2e    # integration tests — needs a reachable database
```

Unit tests cover the pure calculation functions
(`core/calculations/*.spec.ts`) and `UnitConversionService`
independently of any framework/DB wiring. E2e tests
(`test/*.e2e-spec.ts`) boot the real `AppModule` against a live Postgres
and exercise each endpoint's happy path plus the assignment's explicit
edge cases (empty sets array, unsupported unit, empty-result date range,
transaction rollback atomicity, cursor pagination across pages, unit
conversion, PR comparison). See `AI_WORKFLOW.md` for two real bugs these
tests caught that neither `build` nor `lint` would have (a validation-error
flattening gap and a raw-SQL date serialization bug).

## AI-assisted development

See `AI_WORKFLOW.md` for tools used, prompting strategy, concrete examples
of incorrect AI output that had to be corrected, and rejected AI
suggestions — a required deliverable for this assignment, filled in
incrementally rather than reconstructed after the fact.
