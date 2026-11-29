'use strict';
/**
 * App & Auth E2E Tests — Phase 1 & Phase 2
 */
const { Test } = require('@nestjs/testing');
const { ValidationPipe } = require('@nestjs/common');
const bcrypt = require('bcrypt');
const request = require('supertest');
const { AppModule } = require('../src/app.module');
const { InMemoryStoreService } = require('../src/store/in-memory-store.service');

describe('NOIR & GOLD API (e2e)', () => {
  let app;

  beforeAll(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'e2e-test-secret-key';
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health → 200', () => {
    return request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect((res) => {
        expect(res.body.status).toBe('ok');
        expect(res.body.application).toBe('NOIR & GOLD API');
        expect(res.body.version).toBe('1.0.0');
      });
  });

  it('GET /api/auth/me without token → 401', () => {
    return request(app.getHttpServer())
      .get('/api/auth/me')
      .expect(401);
  });

  it('POST /api/auth/register → validation error on short password', () => {
    return request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        fullName: 'Test Guest',
        email: 'short@example.com',
        password: '123',
      })
      .expect(400);
  });

  it('Full auth flow: register → login → me → change-password → profile update', async () => {
    const email = `guest_${Date.now()}@example.com`;

    const regRes = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        fullName: 'Lord Sterling',
        email,
        password: 'SecurePassword123!',
      })
      .expect(201);

    expect(regRes.body.accessToken).toBeDefined();
    expect(regRes.body.user.email).toBe(email);
    expect(regRes.body.user.passwordHash).toBeUndefined();

    const token = regRes.body.accessToken;

    const meRes = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(meRes.body.email).toBe(email);

    await request(app.getHttpServer())
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({
        currentPassword: 'SecurePassword123!',
        newPassword: 'UpdatedPassword456!',
      })
      .expect(200);

    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email,
        password: 'UpdatedPassword456!',
      })
      .expect(200);

    expect(loginRes.body.accessToken).toBeDefined();

    const profileRes = await request(app.getHttpServer())
      .patch('/api/users/profile')
      .set('Authorization', `Bearer ${loginRes.body.accessToken}`)
      .send({
        dietaryPreference: 'Halal',
        seatingPreference: 'Skyline Terrace',
      })
      .expect(200);

    expect(profileRes.body.dietaryPreference).toBe('Halal');
    expect(profileRes.body.seatingPreference).toBe('Skyline Terrace');
  });

  it('rejects malformed profile updates and revokes a deleted administrator’s token', async () => {
    const store = app.get(InMemoryStoreService);
    const api = request(app.getHttpServer());
    const password = 'LocalTestPassword4!';
    const admin = store.createUser({
      email: 'profile-admin@example.com',
      fullName: 'Test Administrator',
      role: 'admin',
      passwordHash: await bcrypt.hash(password, 4),
    });
    const { body: login } = await api.post('/api/auth/login').send({ email: admin.email, password }).expect(200);

    for (const changes of [[], {}, { fullName: null }, { fullName: '   ' }]) {
      await api.patch('/api/users/profile').auth(login.accessToken, { type: 'bearer' }).send(changes).expect(400);
    }
    const { body: profile } = await api.get('/api/users/profile').auth(login.accessToken, { type: 'bearer' }).expect(200);
    expect(profile.fullName).toBe(admin.fullName);
    await api.get('/api/users').auth(login.accessToken, { type: 'bearer' }).expect(200);

    await api.delete('/api/users/profile').auth(login.accessToken, { type: 'bearer' }).expect(200);
    await api.get('/api/users').auth(login.accessToken, { type: 'bearer' }).expect(401);
  });

  it('keeps private review fields out of public responses and clears reviewer details on deletion', async () => {
    const store = app.get(InMemoryStoreService);
    const api = request(app.getHttpServer());
    const { body: registration } = await api.post('/api/auth/register').send({
      fullName: 'Review Test User',
      email: 'reviews@example.com',
      password: 'LocalTestPassword4!',
    }).expect(201);
    const { id } = store.createReview({
      bookingRef: 'private-booking-reference',
      authorId: registration.user.id,
      guestName: registration.user.fullName,
      guestEmail: registration.user.email,
      rating: 5,
    });
    store.updateReview(id, { isApproved: true });

    const { body: reviews } = await api.get('/api/reviews').expect(200);
    const review = reviews.find((entry) => entry.id === id);
    expect(review.rating).toBe(5);
    expect(review).not.toHaveProperty('bookingRef');
    expect(review).not.toHaveProperty('guestEmail');
    expect(review).not.toHaveProperty('authorId');

    await api.delete('/api/users/profile').auth(registration.accessToken, { type: 'bearer' }).expect(200);
    expect(store.findReviewById(id)).toMatchObject({ authorId: null, guestName: null, guestEmail: null });
  });
});
