# Architecture

Status: **planning only — nothing implemented yet.** This document is the
design that implementation must follow; update it if the design changes
during implementation (don't let it drift from reality).

## 1. Tech stack decision

| Concern | Choice | Why |
|---|---|---|
| Framework | NestJS (TypeScript) | Assignment's recommended default; gives DI, module boundaries, and decorators "for free," which directly supports the "separation of concerns / extensibility" grading criterion without hand-rolling a layering convention. |
| Database | PostgreSQL (TypeORM) | See §2 for the full Postgres-vs-Mongo comparison. Short version: the domain is relational (entry → sets, 1:N) and query-heavy on aggregations (PRs, volume trends, muscle-group balance) — Postgres window functions and indexes are a better fit than Mongo's aggregation pipeline for this shape of read pattern, and the schema is stable/well-defined (not a variable/document-shaped domain). |
| ORM | TypeORM | Matches NestJS convention, migrations are explicit (needed to show schema evolution in commit history), repository pattern fits the service layer. |
| Containerization | Docker Compose (app + Postgres) | Required deliverable — `docker compose up` must work. |
| Testing | Jest (unit) + supertest (e2e) | NestJS default toolchain. |

## 2. Database choice: PostgreSQL vs MongoDB

Arguments for Postgres (chosen):
- Workout entries → sets is a clean 1:N relation with a fixed, known shape.
  There's no schema-flexibility need that would justify a document model.
- Features 3 and 4 (PRs, progress charts) are aggregation-over-time-series
  queries — `MAX()`, `GROUP BY date_trunc(...)`, window functions
  (`RANK() OVER (PARTITION BY exercise ORDER BY weight DESC)`) are exactly
  what Postgres is built for, and they're expressible in a single indexed
  query rather than an application-side reduce over documents.
- Strong consistency for concurrent writes (see §7) — row-level locking /
  unique constraints are simpler to reason about than Mongo's
  document-level atomicity when two requests touch overlapping data.
- 50k+ rows/user performance requirement is a textbook B-tree composite
  index case (`(user_id, exercise_id, date)`).

Where Mongo would have been reasonable: if `sets` needed a wildly variable
shape per exercise type (e.g., cardio vs strength having unrelated fields),
a flexible document would avoid a sparse-column relational table. That's not
the case here — `{ reps, weight, unit }` is uniform across all sets.

## 3. Module layout (NestJS)

**Corrected during implementation kickoff**: originally sketched a new
top-level `shared/` folder; the repo's actual convention (see `CLAUDE.md`
"Coding style") puts cross-cutting code in `core/` alongside the existing
guards/decorators/filters/types/utils — reused that instead of introducing
a parallel convention.

```
src/
  modules/
    workout-entries/        # Feature 1 & 2: log entry, list/filter history
      workout-entries.module.ts
      workout-entries.controller.ts
      workout-entries.service.ts
      dto/
      entities/ (WorkoutEntry, WorkoutSet)
    personal-records/        # Feature 3
      personal-records.module.ts
      personal-records.controller.ts
      personal-records.service.ts
    exercises/                # exercise catalog + muscle group mapping (config, not hardcoded)
      exercises.module.ts
      exercises.service.ts
      entities/ (Exercise)
      seed/ (muscle-group mapping seed data)
    progress/                 # Feature 4 (optional) — chart data
    insights/                 # Feature 5 (optional) — plugin-based insight strategies
      insights.module.ts
      insights.service.ts     # orchestrator: runs every registered strategy
      strategies/
        insight-strategy.interface.ts
        most-trained-exercises.strategy.ts
        training-frequency.strategy.ts
        muscle-group-balance.strategy.ts
        training-gaps.strategy.ts
  core/
    units/                  # unit conversion — see §4
      unit-conversion.service.ts
      weight-units.registry.ts   # single conversion-factor table — add a unit here
    calculations/            # pure functions: 1RM (Epley), volume — independently unit-tested
    types/pagination.type.ts  # already exists — reused, not duplicated
    filters/exception.filter.ts  # already exists — reused, not duplicated
```

Rationale: features that are graded on "extensibility" (units, insights) get
their own module with an explicit interface/registry, so the extension point
is structural, not a convention someone has to remember. Everything
cross-cutting (unit conversion, calculations) lives in `core/` per the
existing repo convention rather than a new parallel folder.

## 4. Unit conversion — conversion-factor registry

Requirement: adding `stone` must be "minimal code changes." All *weight*
units convert to kg via a pure multiplicative factor (kg→kg = 1,
lb→kg = 0.45359237, stone→kg = 6.35029318, ...) — there is no per-unit
*logic*, only a per-unit *number*. A class-per-unit strategy pattern would be
over-engineering for that: it trades one line of config for a new file plus
a DI registration. Design instead as a single registry:

```ts
// core/units/weight-units.registry.ts
export const WEIGHT_UNITS: Record<string, { toKgFactor: number; label: string }> = {
  kg:    { toKgFactor: 1,            label: 'Kilograms' },
  lb:    { toKgFactor: 0.45359237,   label: 'Pounds' },
  // stone: { toKgFactor: 6.35029318, label: 'Stone' },  <- adding a unit = this one line
};
```

`UnitConversionService` (still a real, injectable, unit-tested service — not
a static import used everywhere) wraps this registry:

```ts
toKg(unit: string, value: number): number;          // throws UnsupportedUnitException if unknown
fromKg(kgValue: number, targetUnit: string): number;
isSupported(unit: string): boolean;
supportedUnits(): string[];
```

Adding `stone` is **one line** in `WEIGHT_UNITS` — no new file, no new class,
no touching validation/storage/response code, because all of it calls
`unitConversionService.toKg(...)`/`.fromKg(...)`/`.isSupported(...)` rather
than switching on unit strings anywhere else in the codebase.

Why not the class-per-unit strategy pattern here (even though it's the more
"textbook" GoF answer): it would still be swappable/extensible, but adding a
unit would require a new file *and* a provider registration for what is, in
every real case for this domain, just a number. Reserve the interface-based
strategy pattern for §6 (insights) below, where each strategy genuinely has
different *behavior*, not just a different constant — using it here too
would be extensibility theater rather than the minimal change the
requirement actually asks for.

If a future unit ever needed non-linear conversion (there is no such weight
unit in practice — this is a hedge, not a current need), the registry value
could become a small function instead of a factor without changing the
service's public API (`toKg`/`fromKg` signatures stay the same either way).

Storage: every `WorkoutSet` stores both `weight` + `unit` (as entered) *and*
`weightKg` (normalized). All aggregation queries (PRs, volume, trends) run
against `weightKg` for correctness across mixed-unit history, then convert to
the caller's requested unit only at the response boundary.

## 5. Exercise → muscle group mapping — configuration, not business logic

Requirement (verbatim from the assignment): *"Exercise → muscle group
mapping should be configurable (not hardcoded in business logic)."* Design:

- The mapping lives entirely in the `exercises` table (`name`,
  `muscle_group`, `aliases` — see database-schema.md), populated by a seed
  script reading `exercises.seed.json` (or similar), run after migrations.
  **No `.ts` file anywhere contains a switch/if-else mapping an exercise
  name to a muscle group.**
- Any code that needs "what muscle group is this exercise" — the history
  endpoint's `muscleGroup` filter, and (if feature 5 is built) the
  muscle-group-balance insight strategy — goes through
  `ExercisesService.findMuscleGroup(exerciseName)` (a plain lookup query
  against the `exercises` table, matching `name` or `aliases`). Business
  logic never embeds exercise-name knowledge.
- Concretely, "configurable" means: **updating the mapping is editing
  `exercises.seed.json` and re-running the seed script — zero TypeScript
  changes, zero deploys of business logic.** That's the bar this
  requirement is checking for, and it's satisfied by construction (the data
  simply isn't reachable from anywhere except that one table + that one seed
  file).
- What this deliberately does *not* do: a runtime admin API to edit
  mappings without touching the seed file. Not asked for by the assignment
  (no auth, no admin UI in scope) — noted here so it's a documented
  boundary, not a silently missed requirement. If it mattered, adding
  `PATCH /exercises/:name` would be a small addition on top of the same
  `ExercisesService`, not a redesign.

## 6. Insights — plugin pattern (feature 5, optional)

Requirement (verbatim from the assignment): *"The insights endpoint (#5)
should be designed so new insight types can be added without modifying
existing ones (strategy/plugin pattern or similar)."*

Unlike unit conversion (§4), each insight genuinely has different
*behavior* — "most trained exercises" is a `GROUP BY` + count/volume sort,
"training gaps" is a set-difference over date windows, "muscle group
balance" joins against the `exercises` mapping (§5). This is exactly the
case where a class-per-strategy pattern is justified, not over-engineering.

```ts
// insights/strategies/insight-strategy.interface.ts
interface InsightContext {
  userId: string;
  dateFrom: Date;
  dateTo: Date;
}

interface InsightStrategy {
  readonly key: string;               // 'most-trained-exercises', 'training-gaps', ...
  compute(ctx: InsightContext): Promise<unknown>;   // shape is this strategy's own concern
}
```

```ts
// insights/insights.service.ts
@Injectable()
export class InsightsService {
  constructor(
    @Inject(INSIGHT_STRATEGIES) private readonly strategies: InsightStrategy[],
  ) {}

  async getSummary(ctx: InsightContext) {
    const results = await Promise.all(
      this.strategies.map(async (s) => ({ key: s.key, data: await s.compute(ctx) })),
    );
    return { insights: results };
  }
}
```

```ts
// insights/insights.module.ts
@Module({
  providers: [
    InsightsService,
    MostTrainedExercisesStrategy,
    TrainingFrequencyStrategy,
    MuscleGroupBalanceStrategy,
    TrainingGapsStrategy,
    {
      provide: INSIGHT_STRATEGIES,
      useFactory: (...strategies: InsightStrategy[]) => strategies,
      inject: [
        MostTrainedExercisesStrategy,
        TrainingFrequencyStrategy,
        MuscleGroupBalanceStrategy,
        TrainingGapsStrategy,
      ],
    },
  ],
})
export class InsightsModule {}
```

**Adding a new insight type** ("e.g. consistency score"):
1. Create `consistency-score.strategy.ts` implementing `InsightStrategy`.
2. Add it to the two arrays in `insights.module.ts` (`providers` list +
   the `useFactory`/`inject` list) — pure registration, no branching logic.

**What does *not* change:**
- `InsightsService.getSummary()` — iterates whatever strategies it's given;
  has no knowledge of any specific insight.
- Every existing strategy class — each is self-contained, computes its own
  slice, doesn't call or know about the others.
- `GET /workout-entries/insights` controller and its response contract —
  the shape is `{ insights: [{ key, data }, ...] }`; `data` is
  strategy-defined, so the endpoint's Swagger/response type doesn't need a
  new field per insight. This is the key structural choice that makes "no
  modification to existing code" literally true rather than aspirational —
  if the response DTO had one named field per insight type instead of a
  generic array, adding an insight would force editing that DTO (and every
  consumer of it), which would violate the requirement.

**Trade-off, stated explicitly:** the generic `{ key, data: unknown }`
response shape is less precisely typed in Swagger than a fully-modeled DTO
per insight would be. Accepted deliberately — true open-for-extension design
and maximally-specific typing pull in opposite directions here, and the
assignment grades extensibility, not response-schema strictness for this one
endpoint.

**Shared data loading, noted but not required for a working version:** if
multiple strategies end up re-querying overlapping `workout_entries` data
for the same `ctx`, that's duplicated work, not a correctness problem. A
later optimization (not needed for the assignment's scope) would be a
shared `WorkoutHistoryLoader` passed through `InsightContext` that strategies
can pull pre-fetched data from instead of each issuing their own query —
worth mentioning in the video walkthrough as "what I'd do next," not
required to implement.

## 7. Concurrency: same user logging same exercise at the same time

Two requests creating entries for the same `(user_id, exercise_id,
timestamp)` are not a correctness conflict here — two genuinely simultaneous
sets are valid data (e.g., logging from two devices, or a coach + client both
logging). The concern is not lost updates on a shared row, since each
request creates new, independent rows (entry + sets), not updates to an
existing one.
What actually needs protecting:
- Wrap entry + sets creation in a single DB transaction so a bulk-logging
  request is atomic (all sets persist or none do).
- Rely on Postgres's own MVCC for isolation between concurrent inserts — no
  explicit locking needed for pure inserts.
- If a future requirement adds idempotency (e.g., retry-safe client), add an
  optional client-supplied idempotency key with a unique constraint — not
  needed for the current spec, noted here as a documented trade-off.

## 8. Timezone strategy

Store `date` (and all timestamps) in UTC. Trade-off, stated explicitly per
the assignment's requirement to document this: a set logged at 11pm local
time in a UTC-behind timezone may land on a different UTC calendar date than
the user's local calendar date, which affects "daily best" grouping in
features 2 and 4. Mitigation options (pick one when implementing, document
the choice in the README):
- (a) Simple/default: group by UTC date. Acceptable for an assignment scope;
  document the limitation.
- (b) Accept an optional `timezone` query param (IANA name) on
  history/chart endpoints and convert the grouping boundary at query time,
  leaving storage in UTC. More correct, more work — only do this if time
  allows after 1–3 are solid.

## 9. Pagination

Offset pagination (`page`/`limit`) is simpler to implement and sufficient for
a UI with page numbers, but degrades on very large offsets. Cursor pagination
(opaque cursor = base64 of last row's `(date, id)`) is O(1) regardless of
depth and matches the 50k+ rows/user requirement better for infinite-scroll
style history browsing. **Decision: implement cursor pagination for
`GET /workout-entries`**, using `(date DESC, id DESC)` as the sort/cursor
key, backed by a composite index (see docs/database-schema.md). Offset is not
also implemented — pick one and document why, don't build both without a
reason.

## 10. Diagram (request flow for logging a workout, bulk)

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
    loop each entry
        loop each set
            Service->>Units: toKg(set.unit, set.weight)
            Units-->>Service: weightKg
        end
    end
    Service->>DB: BEGIN
    Service->>DB: INSERT entries + sets
    Service->>DB: COMMIT
    DB-->>Service: created rows
    Service-->>Controller: created entries (normalized + original units)
    Controller-->>Client: 201 Created
```
