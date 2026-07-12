# Workout Logging API

> **Status: planning phase.** No code has been written yet. This README is a
> skeleton to be filled in as implementation happens — see `docs/` for the
> detailed design this will be built from, and `CLAUDE.md` for working rules
> and current scope.

## Overview

_TODO once implemented:_ one paragraph — what this service does, who it's
for, which of the 5 core features are implemented (features 4 and 5 are
optional per the assignment brief — state clearly whether they were built).

## Architecture

_TODO:_ summarize `docs/architecture.md` here (tech stack + why, module
layout, the two extensibility points — unit conversion and insights). Include
the sequence diagram (or a simplified version) as the "diagram is a plus."

## Setup

```bash
docker compose up
```

_TODO once the Docker setup exists:_ confirm the one-liner above actually
works end to end, or document the exact fallback steps if it doesn't
(migrations, seeding, env vars).

## API documentation

_TODO:_ pull from `docs/api-design.md` once endpoints are implemented and
their real shapes are confirmed — don't just copy the plan verbatim if
anything changed during implementation.

## Database schema & design decisions

_TODO:_ pull from `docs/database-schema.md`, updated to match the actual
migrations once they exist.

## Trade-offs & what I'd change at scale

_TODO:_ see the "what changes at scale" section in `docs/database-schema.md`
and the "10,000 concurrent coaches" question in `docs/task-checklist.md` —
answer both here for real once the implementation exists to reason about.

## Testing

```bash
npm run test        # unit tests
npm run test:e2e    # integration tests (needs a running Postgres)
```

_TODO:_ note what's covered (calculations, endpoints, edge cases) once
tests exist.
