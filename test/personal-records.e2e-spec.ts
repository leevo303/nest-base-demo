import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { initializeTransactionalContext } from 'typeorm-transactional';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/modules/app.module';

// Requires a reachable database — see test/app.e2e-spec.ts.
initializeTransactionalContext();

describe('PersonalRecordsController (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  const userId = `e2e-pr-user-${Date.now()}`;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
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

    // Deliberately picked so maxWeight, maxVolume and estimated1RM each
    // pick a *different* winning set — the point of the test is proving
    // the three metrics are computed independently, not all from the same
    // "biggest" row.
    await request(app.getHttpServer())
      .post('/api/workout-entries')
      .send({
        userId,
        entries: [
          {
            date: '2026-05-10',
            exerciseName: 'Bench Press',
            sets: [{ reps: 10, weight: 80, unit: 'kg' }], // best volume: 800
          },
          {
            date: '2026-05-20',
            exerciseName: 'Bench Press',
            sets: [{ reps: 1, weight: 120, unit: 'kg' }], // best max weight: 120
          },
          {
            date: '2026-06-10',
            exerciseName: 'Bench Press',
            sets: [{ reps: 5, weight: 115, unit: 'kg' }], // best 1RM: 134.17
          },
          {
            date: '2026-06-28',
            exerciseName: 'Bench Press',
            sets: [{ reps: 3, weight: 118, unit: 'kg' }],
          },
        ],
      })
      .expect(201);
  });

  afterAll(async () => {
    await dataSource.query(
      `DELETE FROM "workout_sets" WHERE "entryId" IN (SELECT "id" FROM "workout_entries" WHERE "userId" = $1)`,
      [userId],
    );
    await dataSource.query(
      `DELETE FROM "workout_entries" WHERE "userId" = $1`,
      [userId],
    );
    await app?.close();
  });

  it('computes maxWeight, maxVolume and estimated1RM independently, with correct dates', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/workout-entries/personal-records')
      .query({ userId, exerciseName: 'Bench Press' })
      .expect(200);

    const { data } = response.body;
    expect(data.maxWeight).toEqual({
      value: 120,
      reps: 1,
      date: '2026-05-20',
    });
    expect(data.maxVolume).toEqual({
      value: 800,
      reps: 10,
      weight: 80,
      date: '2026-05-10',
    });
    expect(data.estimated1RM.value).toBeCloseTo(134.17, 1);
    expect(data.estimated1RM.basedOn).toEqual({ reps: 5, weight: 115 });
    expect(data.estimated1RM.date).toBe('2026-06-10');
  });

  it('converts the result to the requested unit', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/workout-entries/personal-records')
      .query({ userId, exerciseName: 'Bench Press', unit: 'lb' })
      .expect(200);

    expect(response.body.data.maxWeight.value).toBeCloseTo(264.55, 1);
  });

  it('compares two explicit date ranges when all four are given', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/workout-entries/personal-records')
      .query({
        userId,
        exerciseName: 'Bench Press',
        currentFrom: '2026-06-01',
        currentTo: '2026-06-30',
        previousFrom: '2026-05-01',
        previousTo: '2026-05-31',
      })
      .expect(200);

    const { comparison } = response.body.data;
    expect(comparison.current.maxWeight).toBe(118);
    expect(comparison.previous.maxWeight).toBe(120);
    expect(comparison.delta.maxWeight).toBe(-2);
  });

  it('omits comparison when only some of the four range params are given', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/workout-entries/personal-records')
      .query({
        userId,
        exerciseName: 'Bench Press',
        currentFrom: '2026-06-01',
        currentTo: '2026-06-30',
      })
      .expect(200);

    expect(response.body.data.comparison).toBeUndefined();
  });

  it('returns 200 with nulls and a message when there is no data at all', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/workout-entries/personal-records')
      .query({ userId: `${userId}-nobody`, exerciseName: 'Bench Press' })
      .expect(200);

    expect(response.body.data.maxWeight).toBeNull();
    expect(response.body.data.message).toBeTruthy();
  });

  it('rejects an unsupported unit', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/workout-entries/personal-records')
      .query({ userId, exerciseName: 'Bench Press', unit: 'stone' })
      .expect(400);

    expect(response.body.messageCode).toBe('UNSUPPORTED_UNIT');
  });
});
