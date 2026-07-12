# Key flows & edge case handling

Status: **planning only.** This is the operational complement to
architecture.md (which covers structure) — this file covers *behavior*,
especially the edge cases the assignment explicitly grades.

## Request validation flow (applies to every endpoint)

```
Request → ValidationPipe (class-validator DTO)
        → 400, messageErrors: { field: constraintName } — if DTO shape/constraints fail
        → Controller → Service (business-rule checks: unit supported? etc.)
        → 400, messageCode: <specific code> — if a business rule fails
        → DB query/write
        → 500 (generic, logged with full detail server-side, generic
          message client-side) for anything unexpected
```

Two layers on purpose: class-validator catches shape problems (missing
field, wrong type, negative number) before touching the service; the service
catches business-rule problems (unit not in the registry, exercise name
resolves to no muscle group) that DTO validation can't express.

## Edge case → behavior matrix (from the assignment's explicit list)

| Edge case | Behavior |
|---|---|
| Invalid/unsupported weight unit | `400`, `messageCode: UNSUPPORTED_UNIT`, message lists supported units |
| Missing/malformed fields (null date, negative weight/reps, empty sets array) | `400` with per-field `messageErrors: { field: constraintName }` |
| Date range with no data | `200` with `items: []` and a `message`, not `404`/`400` |
| Exercise with only 1 data point (progress chart) | `200` with the single point + `"trend": "insufficient-data"`, not an error, not a fabricated trend |
| Timezone | All storage/queries in UTC; documented limitation on "daily" grouping vs. user local day (see architecture.md §8) |
| Concurrent writes, same user/exercise/time | Both succeed as independent rows (not a conflict — see architecture.md §7); bulk request is one transaction |
| Large datasets (50k+ entries/user) | Cursor pagination + composite indexes (see database-schema.md); no endpoint does an unindexed per-user scan |

## Personal records calculation flow

```
1. Fetch all sets for (userId, exerciseName) [+ optional date range], via
   the (user_id, exercise_name) index — SELECT only what's needed
   (reps, weight_kg, entry.date), not full entry graphs.
2. In one pass (or one SQL query with window functions):
   - maxWeight  = row with MAX(weight_kg)
   - maxVolume  = row with MAX(reps * weight_kg)
   - best1RM    = row with MAX(oneRepMax(weight_kg, reps))
3. Convert the three winning rows' weight_kg → requested unit at the
   response boundary (not before — comparisons must happen in kg to be
   unit-agnostic).
4. If a comparison range was requested, repeat steps 1–3 scoped to each
   sub-range and compute deltas.
```

Prefer doing step 2 as SQL aggregates (`MAX`, plus a computed column or a
subquery ordered by the 1RM expression) over pulling all rows into Node and
reducing in application code — this is the difference that matters at 50k+
rows/user. Pulling everything into memory to compute a max is the kind of
thing that "performs fine in the demo, falls over at the stated scale" — the
assignment explicitly grades for this.

## Bulk logging flow (feature 1)

```
1. Validate the whole payload (all entries) before writing anything.
2. Resolve/convert every set's weight → weightKg via UnitConversionService.
   If any unit is unsupported, fail the whole request before starting a
   transaction (no partial writes to roll back).
3. BEGIN transaction.
4. INSERT one workout_entries row per entry, INSERT its workout_sets rows.
5. COMMIT. On any DB error, ROLLBACK and return 500 (or a specific code if
   it's a constraint violation, e.g. a future negative-weight check that
   somehow got past DTO validation).
6. Return the created rows including both original and normalized weight.
```

## What "done" looks like per endpoint (checklist to apply before commit)

- [ ] DTO with class-validator constraints matching docs/api-design.md
- [ ] Structured error responses for every documented edge case
- [ ] Unit test(s) for any calculation involved (conversion, 1RM, volume)
- [ ] Integration test hitting the actual endpoint (success + at least one
      edge case)
- [ ] Indexes exist for the query pattern this endpoint uses
- [ ] Entry added/updated in docs/api-design.md if the shape changed during
      implementation
