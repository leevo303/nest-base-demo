import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { initializeTransactionalContext } from 'typeorm-transactional';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/modules/app.module';

// Requires a reachable database — see test/app.e2e-spec.ts for why
// initializeTransactionalContext() must run exactly once, here.
initializeTransactionalContext();

describe('WorkoutEntriesController (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  const userId = `e2e-user-${Date.now()}`;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    // AppModule's ValidationPipe is registered as an APP_PIPE provider, which
    // e2e TestingModule instances don't apply automatically the same way a
    // real bootstrap does — set it explicitly so validation actually runs.
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
        transformOptions: {
          exposeDefaultValues: true,
          enableImplicitConversion: true,
        },
      }),
    );
    await app.init();

    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    await dataSource.query(
      `DELETE FROM "workout_sets" WHERE "entryId" IN (SELECT "id" FROM "workout_entries" WHERE "userId" LIKE 'e2e-user-%')`,
    );
    await dataSource.query(
      `DELETE FROM "workout_entries" WHERE "userId" LIKE 'e2e-user-%'`,
    );
    await app?.close();
  });

  it('logs a bulk entry, normalizing lb to kg', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/workout-entries')
      .send({
        userId,
        entries: [
          {
            date: '2026-07-01',
            exerciseName: 'Bench Press',
            sets: [
              { reps: 5, weight: 100, unit: 'kg' },
              { reps: 5, weight: 225, unit: 'lb' },
            ],
          },
        ],
      })
      .expect(201);

    const [entry] = response.body.data.created;
    expect(entry.exerciseName).toBe('Bench Press');
    expect(entry.sets).toHaveLength(2);
    expect(entry.sets[0].weightKg).toBe(100);
    expect(entry.sets[1].weightKg).toBeCloseTo(102.06, 1);
    // password/internal fields must never leak — sanity check the DTO
    // whitelist actually applied (core rule from CLAUDE.md coding style).
    expect(entry).not.toHaveProperty('createdAt');
  });

  it('rejects an empty sets array with a structured 400', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/workout-entries')
      .send({
        userId,
        entries: [{ date: '2026-07-01', exerciseName: 'Squat', sets: [] }],
      })
      .expect(400);

    expect(response.body.success).toBe(false);
    // Array-form path: the key itself is the literal string
    // "entries[0].sets" (a flat map), not a nested "entries" -> [0] -> "sets"
    // structure — the dotted-string overload of toHaveProperty would parse
    // it as the latter and fail to find it.
    expect(response.body.messageErrors).toHaveProperty(
      ['entries[0].sets'],
      'arrayNotEmpty',
    );
  });

  it('rejects an unsupported unit with messageCode UNSUPPORTED_UNIT, not a generic 400', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/workout-entries')
      .send({
        userId,
        entries: [
          {
            date: '2026-07-01',
            exerciseName: 'Curl',
            sets: [{ reps: 5, weight: 10, unit: 'stone' }],
          },
        ],
      })
      .expect(400);

    expect(response.body.messageCode).toBe('UNSUPPORTED_UNIT');
  });

  it('rolls back the whole batch when one entry in it is invalid (transaction atomicity)', async () => {
    const atomicityUserId = `${userId}-atomicity`;

    await request(app.getHttpServer())
      .post('/api/workout-entries')
      .send({
        userId: atomicityUserId,
        entries: [
          {
            date: '2026-07-01',
            exerciseName: 'Deadlift',
            sets: [{ reps: 5, weight: 100, unit: 'kg' }],
          },
          {
            date: '2026-07-01',
            exerciseName: 'Curl',
            sets: [{ reps: 5, weight: 10, unit: 'stone' }],
          },
        ],
      })
      .expect(400);

    const rows = await dataSource.query(
      `SELECT count(*) FROM "workout_entries" WHERE "userId" = $1`,
      [atomicityUserId],
    );
    expect(Number(rows[0].count)).toBe(0);
  });

  describe('GET /workout-entries (history)', () => {
    const historyUserId = `${userId}-history`;

    beforeAll(async () => {
      await request(app.getHttpServer())
        .post('/api/workout-entries')
        .send({
          userId: historyUserId,
          entries: [
            {
              date: '2026-06-01',
              exerciseName: 'Bench Press',
              sets: [{ reps: 5, weight: 90, unit: 'kg' }],
            },
            {
              date: '2026-06-15',
              exerciseName: 'Bench Press',
              sets: [{ reps: 5, weight: 95, unit: 'kg' }],
            },
            {
              date: '2026-06-20',
              exerciseName: 'Deadlift',
              sets: [{ reps: 3, weight: 150, unit: 'kg' }],
            },
          ],
        })
        .expect(201);
    });

    it('paginates with a cursor, newest first, no overlap between pages', async () => {
      const page1 = await request(app.getHttpServer())
        .get('/api/workout-entries')
        .query({ userId: historyUserId, limit: 2 })
        .expect(200);

      expect(page1.body.data.items).toHaveLength(2);
      expect(page1.body.data.items[0].date).toBe('2026-06-20');
      expect(page1.body.data.hasMore).toBe(true);

      const page2 = await request(app.getHttpServer())
        .get('/api/workout-entries')
        .query({
          userId: historyUserId,
          limit: 2,
          cursor: page1.body.data.nextCursor,
        })
        .expect(200);

      expect(page2.body.data.items).toHaveLength(1);
      expect(page2.body.data.items[0].date).toBe('2026-06-01');
      expect(page2.body.data.hasMore).toBe(false);

      const page1Ids = page1.body.data.items.map((i: { id: string }) => i.id);
      const page2Ids = page2.body.data.items.map((i: { id: string }) => i.id);
      expect(page1Ids.some((id: string) => page2Ids.includes(id))).toBe(
        false,
      );
    });

    it('converts weights to the requested unit', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/workout-entries')
        .query({
          userId: historyUserId,
          exerciseName: 'Deadlift',
          unit: 'lb',
        })
        .expect(200);

      const [set] = response.body.data.items[0].sets;
      expect(set.unit).toBe('lb');
      expect(set.weightKg).toBe(150);
      expect(set.weight).toBeCloseTo(330.69, 1);
    });

    it('returns 200 with an empty array and a message for a date range with no data', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/workout-entries')
        .query({
          userId: historyUserId,
          dateFrom: '2020-01-01',
          dateTo: '2020-01-31',
        })
        .expect(200);

      expect(response.body.data.items).toEqual([]);
      expect(response.body.data.message).toBeTruthy();
    });
  });
});
