# NestJS Base

A minimal NestJS 11 + TypeORM + PostgreSQL base: JWT authentication and user management, meant as a starting point for new services.

## Stack

- [NestJS 11](https://nestjs.com/) (Express platform)
- PostgreSQL via [TypeORM](https://typeorm.io/) (+ [typeorm-transactional](https://github.com/Aliheym/typeorm-transactional))
- JWT auth (`@nestjs/jwt`, HS256) with role-based access control
- Swagger/OpenAPI docs, Winston logging, class-validator/class-transformer DTOs

## Getting started

### 1. Environment

```bash
cp .env.example .env
```

Fill in `DATABASE_*`, `JWT_SECRET` (a long random string — see the comment in `.env.example` for how to generate one), and optionally `CORS_ORIGIN` / `SEED_ADMIN_PASSWORD`. Startup fails fast with a clear error if any required variable is missing (validated in `src/modules/app.module.ts`).

### 2. Database

```bash
docker compose up -d database
npm run typeorm:run-migrations
```

The initial migration seeds a `ROOT` account (`userName: root`). Its password comes from `SEED_ADMIN_PASSWORD` if set, otherwise a random one is generated and printed once to the migration log — save it, it isn't shown again.

### 3. Run

```bash
npm install
npm run start:dev     # watch mode
npm run start:prod    # after `npm run build`
```

Or via Docker: `docker compose up`.

The API is served under the `/api` prefix (e.g. `POST /api/auth/login`). Swagger docs are available at `/api-docs` when `API_DOC_STATUS=public`.

## Testing

```bash
npm run test        # unit tests
npm run test:e2e     # e2e tests — needs a reachable database, see above
npm run test:cov     # coverage
```

## Project layout

```
src/
  core/        # cross-cutting: guards, decorators, filters, base controller/service,
               # logger, constants, entity base class, utils (hashing, etc.)
  database/    # TypeORM migrations
  modules/
    app.module.ts       # root module: config validation, global guard/pipe/filter, feature modules
    auth/                # login, refresh, change-password
    user/                 # user CRUD (controller + service + DTOs + entity)
    health/              # GET /api/health (liveness + DB check, unauthenticated)
```

Each feature module follows the same shape: `*.controller.ts` (routes, guarded by `@Auth()`), `*.service.ts` (extends `BaseService` for common CRUD), `dto/request.dto.ts` / `dto/response.dto.ts`, `entities/*.entity.ts`.

### Conventions worth knowing

- **Auth**: `@Auth()` (see `core/decorator/auth.decorator.ts`) requires a valid access token; `@Auth(Role.ADMIN, Role.ROOT)` additionally restricts by role. Apply it at the controller or method level — don't wire `AuthenticateUser`/`RolesGuard` by hand.
- **Responses**: controllers return via `this.successResponse(data, ResponseDto)` / `this.failResponse(...)` (from `BaseController`). Response DTOs must mark every field with `@Expose()` — fields without it are stripped, which is what keeps things like the password hash out of API responses.
- **Pagination**: list endpoints take `PaginationRequestDto` (`page`, `perPage`) and return via `this.paginatedResponse(...)`.
- **Passwords**: hashed with bcrypt (`core/utils`). Never accept a `password` field on a generic update endpoint — password changes only go through `AuthService.changePassword`.

## Deployment

See `Dockerfile` / `docker-compose.yml`. Set `CORS_ORIGIN` to your real frontend origin(s) in production — it's wide open (disabled) by default when unset.
