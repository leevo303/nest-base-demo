import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { initializeTransactionalContext } from 'typeorm-transactional';
import { AppModule } from '../src/modules/app.module';

// Requires a reachable database (see .env / docker-compose.yml) since
// AppModule wires up TypeOrmModule at bootstrap time. Mirrors main.ts:
// typeorm-transactional needs its storage driver initialized exactly once
// before any DataSource is created, and the app is built once for the
// whole suite (not per test) so that only happens once.
initializeTransactionalContext();

describe('AppController (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('/api/health (GET) reports the app and database as up', () => {
    return request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect(({ body }) => {
        expect(body.status).toBe('ok');
      });
  });

  it('/api/users (GET) requires authentication', () => {
    return request(app.getHttpServer()).get('/api/users').expect(401);
  });
});
