'use strict';
/**
 * App E2E Test — Phase 1
 * Tests that the NestJS application boots and the health endpoint responds correctly.
 */
const { Test } = require('@nestjs/testing');
const request  = require('supertest');
const { AppModule } = require('../src/app.module');

describe('AppController (e2e)', () => {
  let app;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health → 200 with correct body', () => {
    return request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect((res) => {
        expect(res.body.data.status).toBe('ok');
        expect(res.body.data.application).toBe('NOIR & GOLD API');
        expect(res.body.data.version).toBe('1.0.0');
        expect(res.body.success).toBe(true);
      });
  });

  it('GET /api/nonexistent → 404', () => {
    return request(app.getHttpServer())
      .get('/api/nonexistent')
      .expect(404);
  });
});
