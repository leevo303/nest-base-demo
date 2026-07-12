# CLAUDE.md — Everfit Workout Logging API

This file is auto-loaded by Claude Code every session in this directory. It is
the source of truth for scope, architecture decisions, and working rules for
this take-home assignment. Read `docs/` for the detailed design; this file
holds the rules that must not be violated.

## Mandatory pre-work checklist — read before touching anything

This file alone is not enough context to implement correctly. Before
writing or editing any code, or answering any design question, in this
repo:

1. Read `docs/task-checklist.md` first — it's the current status (what's
   done, what's not, what's optional).
2. Read whichever of these are relevant to the task at hand, in full, not
   skimmed:
   - `docs/architecture.md` — module layout, the three extensibility
     designs (units §4, muscle-group mapping §5, insights §6), concurrency,
     timezone, pagination decisions
   - `docs/database-schema.md` — table/column definitions, indexes, the ER
     diagram, and the explicit "why not a PR table" reasoning
   - `docs/api-design.md` — exact request/response shapes and validation
     rules per endpoint, the shared error format
   - `docs/flows.md` — the edge-case → behavior matrix and per-endpoint
     "done" checklist
3. If a task requires a decision that isn't already answered in these docs
   or in this file, **stop and ask the user** rather than deciding silently
   and moving on — then update the relevant doc with the decision once
   made, so the next session doesn't have to re-ask.
4. If something in code ends up contradicting a doc (the doc is stale),
   say so explicitly and fix the doc — don't silently let them drift apart.
   These docs are the deliverable's design explanation, not a one-time
   planning artifact to discard once code exists.

Practical effect for the user: you don't need to say "read the docs first"
in every prompt — this file mandates it. A prompt as short as "implement
the log-workout-entry endpoint" is enough; this checklist is what makes
that safe to say.

## Repo repurposing note

This repo (`nest-base`) started as a kindergarten-management backend that was
cleaned up into a generic NestJS base (auth, user module, guards, base
controller/service, exception filter, response envelope, pagination helper,
health check, Docker/ESLint/CI tooling). **Decision: reuse that
infrastructure as the foundation for this assignment** rather than starting a
new repo. Concretely:

- **Keep**: `BaseController`/`BaseService` patterns, the structured
  response/error envelope, `PaginationRequestDto` + `paginatedResponse`
  helper, the global `ValidationPipe`/`ExceptionFilter` setup, health check,
  Docker Compose + Dockerfile, ESLint/Prettier/Jest config, the `User` entity
  and `user`/`auth` modules (left as-is, functional, but see below).
- **Do not gate the new workout endpoints behind the existing JWT auth.**
  The assignment is explicit: *"No authentication required — pass userId as
  a parameter."* New controllers (`workout-entries`, `personal-records`, ...)
  must **not** use the `@Auth()` decorator. The existing `auth`/`user`
  modules can stay in the codebase (they don't hurt, and demonstrate
  layering) but are not part of this assignment's grading surface — don't
  spend time extending them.
- **`userId` is a free-form parameter, not a foreign key.** Do not require it
  to match a row in the existing `users` table — the assignment doesn't ask
  for user management, just a `userId` string/uuid passed by the caller. The
  existing `users` table and the new `workout_entries` table are
  intentionally decoupled.
- **Existing migration**: the current migration only creates a `users`
  table. New migrations are needed for `exercises`, `workout_entries`,
  `workout_sets` (see docs/database-schema.md) — add them, don't rewrite the
  existing one.
- If asked to explain "why does a no-auth assignment have a JWT auth module
  in it" during the video walkthrough: it's pre-existing base infrastructure
  reused for speed, deliberately not applied to this assignment's endpoints
  per the stated requirement — say that plainly, don't hide it.

## Confidentiality

This is a take-home assignment from a company (Everfit) under an explicit
confidentiality request from the recruiter. Do not paste assignment content,
company name, or task details into any public tool, artifact, third-party
service, or shared link. Local files and private git history are fine.

## Scope (per the assignment email)

The recruiter's email explicitly says: **Core Features 4 and 5 may be
skipped.** Default working scope is therefore:

- ✅ Feature 1 — Log a workout entry (bulk logging, unit conversion)
- ✅ Feature 2 — Get workout history (filters, pagination, unit conversion)
- ✅ Feature 3 — Get personal records (max weight, max volume, 1RM, PR
  comparison across time ranges)
- ⏭️ Feature 4 — Progress chart data — **optional**, only attempt after 1–3
  are solid and tested
- ⏭️ Feature 5 — Workout summary & insights — **optional**, only attempt
  after 1–3 are solid and tested

Do not sink time into 4/5 at the expense of 1–3 being production-quality.
If time allows, 4 and 5 are worth attempting because the architecture write-up
explicitly asks about the insights plugin pattern — but a working plugin
*design* discussed in the README/video counts for a lot even without full
implementation. Confirm with the user before starting 4/5.

All edge cases and error handling requirements apply to whatever features are
implemented — they are not optional.

## Tech stack (decided, see docs/architecture.md for justification)

- **NestJS** (TypeScript) — matches the assignment's recommendation; this
  repo already has a clean NestJS base to build on (see "Repo repurposing
  note" above).
- **PostgreSQL** via TypeORM — relational data (entries → sets, 1:N),
  aggregation-heavy queries (PRs, volume, trends), strong indexing needs on
  `(user_id, exercise_id, date)`. See docs/database-schema.md for the full
  justification against MongoDB.
- **Docker Compose** for local dev (app + Postgres), required deliverable.
- No auth — `userId` passed as a parameter, per the assignment.

## Architecture rules (non-negotiable — these map directly to grading criteria)

1. **Unit conversion must be a swappable strategy/table, not inline
   `if/else`.** Adding `stone` must mean adding one entry to a conversion
   registry, not touching call sites. See docs/architecture.md §Unit
   Conversion.
2. **Exercise → muscle group mapping must be data, not code.** Seeded/config
   table, not a hardcoded switch statement.
3. **Insights (feature 5, if implemented) must use a plugin/strategy
   registry** — each insight type is a class implementing a common interface,
   registered in a list. Adding an insight = adding a class + one line of
   registration, not editing an existing insight's code.
4. **Every monetary/numeric-sensitive calculation (unit conversion, 1RM,
   volume, PR comparison) needs unit tests first.** These are the
   "problem-solving" and "testing" criteria — write tests before or alongside
   the calculation code, not after everything else "works."
5. **All list endpoints must be paginated and indexed for 50k+ rows/user.**
   No endpoint may do an unbounded table scan per user. State the indexing
   strategy in docs/database-schema.md before writing the migration.
6. **Errors are structured, not ad-hoc.** One consistent error response shape
   (see docs/api-design.md) used via a global exception filter — no endpoint
   invents its own error format.
7. **Timezone**: store all dates in UTC. Document the trade-off (client is
   responsible for local-day boundaries) in the README — do not silently
   guess a timezone server-side.

## Coding style & clean code

Grading explicitly includes "code architecture" and "code quality" as
separate criteria from "does it work" — this section is not optional polish.

**Formatting/linting — zero tolerance, not a suggestion:**
- ESLint + Prettier are already configured in this repo (flat config,
  `eslint.config.mjs`). Run `npm run lint` before considering any chunk of
  work done. The bar already achieved in this repo's history is **0
  errors** (a couple of pre-existing warnings on `supertest` typing are the
  only accepted exception) — match that, don't regress it.
- `npm run build` (TypeScript compile) must pass with 0 errors before
  calling anything done.

**Naming & file layout — match what's already in this repo, don't invent a
parallel convention:**
- One resource per module folder: `workout-entries/workout-entries.
  controller.ts`, `.service.ts`, `.module.ts`, `dto/request.dto.ts`,
  `dto/response.dto.ts`, `entities/*.entity.ts` — same shape as the existing
  `user/` module.
- Classes: `PascalCase` + role suffix (`WorkoutEntriesController`,
  `WorkoutEntriesService`, `CreateWorkoutEntryRequestDto`). Files:
  `kebab-case.role.ts`.
- Shared/cross-cutting code goes in `core/` (guards, decorators, filters,
  types, utils — see the existing `core/` tree), not duplicated per module.

**No dead code, ever, not even temporarily:**
- No commented-out code blocks left "just in case." Delete it — git history
  is the undo button, not a comment.
- No unused imports, unused variables, unused DTO fields. If a DTO field
  isn't validated/used, it doesn't belong on the DTO.
- No `console.log` debugging left behind (this repo already had one removed
  during cleanup — don't reintroduce the habit). Use the existing
  `core/logger` (Winston) if server-side logging is actually needed.

**Comments — why, not what:**
- Don't write a comment that restates what the next line obviously does.
  Write one when there's a non-obvious reason for a choice (e.g., "stored
  denormalized because PR queries need index-only aggregation at 50k+
  rows" — the kind of reasoning already used throughout `docs/`).
- No multi-paragraph doc-comment blocks on simple methods. If an endpoint
  needs that much explanation, it belongs in `docs/api-design.md`, not a
  code comment.

**Types — no `any` as a shortcut:**
- Every request boundary is a class-validator DTO (matches this repo's
  existing pattern — see `user/dto/request.dto.ts`). No controller method
  takes a raw untyped body.
- No `as any` / `as unknown as X` to silence a type error — if the types
  don't line up, that's a signal to fix the shape, not suppress the
  checker. (The existing codebase has a few pre-existing `as unknown as X`
  casts from before this cleanup — don't copy that pattern into new code;
  it's tolerated debt, not a convention to extend.)
- Reuse `core/types/pagination.type.ts`, `core/types/response.type.ts`,
  `core/types/httpException.type.ts` rather than inventing parallel
  pagination/response/error types for the workout domain.

**Reuse over reinvention:**
- New services extend `BaseService<Entity>` (`core/services/base.service.ts`)
  for standard CRUD — only add custom methods for genuinely
  domain-specific queries (PR aggregation, insights, unit conversion).
- New controllers extend `BaseController` and use
  `this.successResponse()`/`this.failResponse()`/`this.paginatedResponse()`
  — do not hand-roll a different response shape per endpoint.
- Don't re-implement pagination, error formatting, or the exception filter
  per module — they're global (see Architecture rule #6 above).

**Function/class size — single responsibility, not a hard line count:**
- If a service method needs a `// step 1 / step 2 / step 3` comment
  structure to follow, it's a signal to extract those steps into named
  private methods (or separate calculation functions under
  `shared/calculations/`) instead.
- Pure calculation logic (1RM, volume, unit conversion) lives in small,
  independently-testable functions/services — not inlined inside a
  controller or a 100-line service method. This is also what makes the
  "unit tests for calculations" requirement (Architecture rule #4)
  realistic to satisfy.

**Don't over-engineer beyond what's asked:**
- The extensibility patterns in `docs/architecture.md` (§4–§6) are
  explicitly required by the assignment — implement those. Don't invent
  additional abstraction layers, generic repositories, or config systems
  beyond what those three sections describe "just in case." Three similar
  lines beat a premature abstraction.

## Working process for this assignment

1. **No code until the user explicitly says to start implementing.**
   Implementation started once the user said "bắt đầu implement".
2. **Commit at the end of every phase — the user has explicitly asked for
   this, standing instruction, no need to ask each time.** This is also
   graded directly ("evidence of iterative development, not one giant
   commit"). Cadence: one commit per logical unit (shared building blocks,
   exercises module + migration, workout-entries entities + migration,
   feature 1 endpoint, feature 2 endpoint, feature 3 endpoint, tests, docs
   sync, docker setup...) — matches the phases in the working todo list.
   Message format, exactly as specified by the user:
   `<type>: [<scope>] <description>` — e.g.
   `chore: [base] init base`,
   `feat: [workout-entries] bulk log endpoint`,
   `feat: [personal-records] PR calculation`,
   `test: [units] unit conversion service tests`,
   `docs: [api-design] sync PR endpoint response shape`.
   Use conventional-commit types (`feat`, `fix`, `chore`, `test`, `docs`,
   `refactor`) for `<type>`; `<scope>` is the module/area touched.
   (Note: this overrides the general "never auto-commit" preference — that
   preference is about not committing *without being asked*; the user has
   now explicitly asked, for this project, up front. Still don't commit
   mid-phase / half-working code — one commit per completed logical unit.)
4. Keep `AI_WORKFLOW.md` updated *as you go*, not reconstructed from memory
   at the end. Every session that produces meaningful AI-assisted work should
   add an entry: what was asked, what AI produced, what was wrong/corrected
   (if anything), what was rejected (if anything).
5. Before marking any endpoint "done," it must have: input validation,
   structured error handling, at least one unit test for any calculation
   logic involved, and an entry in docs/api-design.md.

## Deliverables checklist (see docs/task-checklist.md for the detailed version)

- [ ] GitHub repo, clean iterative commit history
- [ ] `README.md` — architecture overview, setup (`docker compose up`), API
      docs, schema explanation, trade-offs / scale-up section
- [ ] `AI_WORKFLOW.md` — tools used, ≥2 corrected-AI-mistake examples, ≥1
      rejected-AI-suggestion example, prompting strategy
- [ ] Video walkthrough (15–20 min, English) — see docs/task-checklist.md for
      the required content list
- [ ] Reply-all with a time estimate **before** starting (candidate's action,
      not Claude's — remind the user if it looks like this hasn't happened)
