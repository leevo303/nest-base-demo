# API design

Status: **planning only — nothing implemented yet.** Base path: `/api`. No
auth; `userId` is a required parameter on every endpoint (query param for
GET, body field for POST). All endpoints return JSON.

## Error response shape (consistent across every endpoint)

**Corrected during implementation kickoff** — this section originally
invented a `code`/`errors[]` shape before the actual reused infrastructure
had been read closely. The *real* shape, produced automatically by the
existing `core/filters/exception.filter.ts` +
`core/types/httpException.type.ts` (already wired globally, see
`app.module.ts`), is:

```json
{
  "success": false,
  "statusCode": 400,
  "messageCode": "UNSUPPORTED_UNIT",
  "message": "Unsupported weight unit: stone. Supported: kg, lb.",
  "messageErrors": { "sets[0].weight": "min" },
  "data": null
}
```

- `statusCode` — HTTP status.
- `messageCode` — machine-readable code, one value of the shared
  `MessageCode` enum (`core/constants/message.code.ts`). Add
  workout-domain values here (`UNSUPPORTED_UNIT`, `EXERCISE_NAME_REQUIRED`,
  ...) the same way `auth`/`user` already do — **do not** invent a
  separate error-code enum for this domain.
- `message` — human-readable text, only set explicitly where it adds
  something `messageCode` doesn't (e.g. listing supported units).
- `messageErrors` — present only for DTO validation failures (thrown by the
  global `ValidationPipe`). It's a **flat map** of `field → failed
  constraint name` (e.g. `min`, `arrayNotEmpty`, `isPositive` — the raw
  class-validator constraint key, not a prose sentence), built
  automatically by the exception filter from `class-validator`'s
  `ValidationError[]`. New DTOs don't need to do anything to get this —
  it's automatic as long as they use class-validator decorators.

Success responses:

```json
{ "success": true, "statusCode": 200, "data": { ... } }
```

Implemented via the existing global exception filter + response-transform
interceptor + `ValidationPipe`, all already wired as `APP_FILTER`/`APP_PIPE`
in `app.module.ts` — reuse it, don't invent a second convention. Controllers
use the inherited `this.successResponse(...)` / `this.failResponse(...)` /
`this.paginatedResponse(...)` from `BaseController`
(`core/controllers/api.controller.ts`) exactly like the existing `user`
module does — don't `res.json(...)` or throw a raw `HttpException` by hand.

## 1. `POST /workout-entries` — log workout entry (bulk)

Request:
```json
{
  "userId": "user-123",
  "entries": [
    {
      "date": "2026-07-01",
      "exerciseName": "Bench Press",
      "sets": [
        { "reps": 5, "weight": 100, "unit": "kg" },
        { "reps": 5, "weight": 225, "unit": "lb" }
      ]
    },
    {
      "date": "2026-07-01",
      "exerciseName": "Squat",
      "sets": [{ "reps": 5, "weight": 140, "unit": "kg" }]
    }
  ]
}
```

Validation:
- `userId` required, non-empty.
- `entries` required, non-empty array.
- each `entry.date` required, valid ISO date, not in the future (decide
  during implementation whether future dates are an error or just unusual —
  document the decision).
- each `entry.exerciseName` required, non-empty string.
- each `entry.sets` required, **non-empty array** (empty sets array is an
  explicit edge case from the assignment → `400`, `messageErrors:
  { "entries[i].sets": "arrayNotEmpty" }`).
- each `set.reps` required, integer > 0 (negative/zero → `400`,
  `messageErrors` entry from `@IsPositive()`/`@Min(1)`).
- each `set.weight` required, number > 0 (negative/zero → `400`, same
  pattern).
- each `set.unit` required, must be a **registered** unit — checked in the
  service (business rule, not expressible as a class-validator decorator
  since the valid set is dynamic/config-driven), thrown as `400` with
  `messageCode: MessageCode.UNSUPPORTED_UNIT` and a `message` listing
  supported units — distinct from a generic validation error so the client
  can react specifically without string-matching.

Response `201`:
```json
{
  "success": true,
  "data": {
    "created": [
      {
        "id": "entry-uuid",
        "userId": "user-123",
        "date": "2026-07-01",
        "exerciseName": "Bench Press",
        "sets": [
          { "id": "set-uuid", "reps": 5, "weight": 100, "unit": "kg", "weightKg": 100 },
          { "id": "set-uuid", "reps": 5, "weight": 225, "unit": "lb", "weightKg": 102.06 }
        ]
      }
    ]
  }
}
```

Whole request is one DB transaction: partial success is not possible — either
all entries in the batch are created or none are (`500`/`400` rolls back
everything). This is a deliberate simplicity choice; document it as a
trade-off (alternative: per-entry partial success with a multi-status
response — more complex, not implemented by default).

## 2. `GET /workout-entries` — workout history

Query params:

| param | required | notes |
|---|---|---|
| `userId` | yes | |
| `exerciseName` | no | partial match (case-insensitive substring) |
| `dateFrom`, `dateTo` | no | inclusive range, ISO date |
| `muscleGroup` | no | matched via the `exercises` mapping table |
| `unit` | no | default `kg`; response weights converted to this unit |
| `cursor` | no | opaque cursor for pagination (see architecture.md §8) |
| `limit` | no | default 20, max 100 |

Response `200`:
```json
{
  "success": true,
  "data": {
    "items": [ { "id": "...", "date": "...", "exerciseName": "...", "sets": [...] } ],
    "nextCursor": "opaque-string-or-null",
    "hasMore": true
  }
}
```

Empty result (date range with no data, or no match): `200` with
`"items": []`, **not** a `404` — matches the assignment's explicit "return
empty result with appropriate message, not an error." Add a `"message"`
field when `items` is empty, e.g. `"No workout entries found for the given
filters."`.

## 3. `GET /workout-entries/personal-records` — PRs

Query params: `userId` (required), `exerciseName` (required, **exact**
match — a PR is scoped to one specific exercise, unlike history's partial
match), `unit` (optional, default kg).

**Comparison range — decided during implementation**: explicit
`currentFrom`, `currentTo`, `previousFrom`, `previousTo` (all four ISO
dates), not a `period=this-month`/`last-month` shorthand. Reasons: (a) it
avoids baking a calendar/timezone-dependent notion of "month boundary"
into the server — the client (which knows the user's local calendar)
computes the two ranges and passes them explicitly; (b) it's symmetric
with `dateFrom`/`dateTo` already used elsewhere in this API. Lenient
all-or-nothing: `comparison` is computed only when **all four** are
present; if only some are given, they're ignored (no validation error) and
`comparison` is simply omitted — documented behavior, not a bug.

Response `200`:
```json
{
  "success": true,
  "data": {
    "exerciseName": "Bench Press",
    "unit": "kg",
    "maxWeight": { "value": 120, "reps": 3, "date": "2026-06-10" },
    "maxVolume": { "value": 1000, "reps": 10, "weight": 100, "date": "2026-05-20" },
    "estimated1RM": { "value": 131.3, "basedOn": { "reps": 5, "weight": 115 }, "date": "2026-06-28" },
    "comparison": {
      "current": { "maxWeight": 120, "estimated1RM": 131.3 },
      "previous": { "maxWeight": 115, "estimated1RM": 126.5 },
      "delta": { "maxWeight": 5, "estimated1RM": 4.8 }
    }
  }
}
```

`comparison` is omitted (not null-filled) when no comparison range was
requested. Single-data-point exercises still return `maxWeight`/`maxVolume`/
`estimated1RM` (all well-defined with 1 point) — the "no trend possible"
edge case applies to feature 4 (progress chart), not feature 3.

No workout data at all for `(userId, exerciseName)`: `200`, not an error —
`maxWeight`/`maxVolume`/`estimated1RM` are `null` and a `message` explains
why, matching the assignment's "empty result, not an error" principle
applied to this endpoint too (only the history endpoint's exact wording
mentions "date ranges," but the same reasoning clearly extends here).

1RM formula (Epley): `weight * (1 + reps / 30)`, computed in
`core/calculations/one-rep-max.ts` as a pure, independently unit-tested
function — not inlined in the service. SQL does the *ranking* (which set
wins each metric, via `ORDER BY ... DESC LIMIT 1` per docs/flows.md, not
pulling all rows into Node), but the *displayed* 1RM/volume values are
computed by calling the same tested TS functions on the winning row —
avoids two slightly-different implementations of the same formula
(SQL's `/30.0` vs TS's `/30`) drifting apart.

## 4. `GET /workout-entries/progress` — progress chart (optional, feature 4)

Sketched here for completeness; only build if 1–3 are done and time remains.

Query: `userId`, `exerciseName`, `period` (`1M`/`3M`/`6M`/custom
`dateFrom`+`dateTo`), `aggregation` (`daily`|`weekly`|`monthly`, default
`daily`), `unit`.

Response: array of `{ period: "2026-06-01", bestWeight: 100, volume: 2500 }`.
Single-data-point series: return the one point plus
`"trend": "insufficient-data"` instead of a computed trend direction —
explicit edge case from the assignment.

## 5. `GET /workout-entries/insights` — summary & insights (optional, feature 5)

Sketched here for completeness; only build if 1–3 (and ideally 4) are done.

Query: `userId`, `dateFrom`, `dateTo` (or `period`).

Response: `{ "insights": [ { "key": "most-trained-exercises", "data": {...} }, { "key": "training-gaps", "data": {...} }, ... ] }` —
one entry per registered `InsightStrategy` (see architecture.md §5). Adding a
strategy adds an array entry automatically; the endpoint's response shape
does not need to change.
