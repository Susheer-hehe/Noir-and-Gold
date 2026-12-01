'use strict';
/**
 * App & Auth E2E Tests — Phase 1 & Phase 2
 */
const { Test } = require('@nestjs/testing');
const { ValidationPipe } = require('@nestjs/common');
const bcrypt = require('bcrypt');
const request = require('supertest');
const { AppModule } = require('../src/app.module');
const { PRIVATE_EVENT_VENUES, ROLES } = require('../src/common/constants');
const { MailService } = require('../src/mail/mail.service');
const { InMemoryStoreService } = require('../src/store/in-memory-store.service');

describe('NOIR & GOLD API (e2e)', () => {
  let app;

  beforeAll(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'e2e-test-secret-key';
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).overrideProvider(MailService).useValue({
      sendEventConfirmation: jest.fn(),
      sendEventCancellation: jest.fn(),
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

  describe('Team integration', () => {
    let api;
    let adminToken;
    const password = 'LocalTestPassword4!';
    const bearer = { type: 'bearer' };
    const venue = PRIVATE_EVENT_VENUES[0];
    const time = '19:00';

    beforeAll(async () => {
      api = request(app.getHttpServer());
      const admin = app.get(InMemoryStoreService).createUser({
        email: 'team-admin@example.com',
        fullName: 'Team Test Administrator',
        role: ROLES.ADMIN,
        passwordHash: await bcrypt.hash(password, 4),
      });
      const { body } = await api.post('/api/auth/login').send({ email: admin.email, password }).expect(200);
      adminToken = body.accessToken;
    });

    async function registerMember(email) {
      const { body } = await api.post('/api/auth/register').send({
        fullName: 'Team Test Member', email, password,
      }).expect(201);
      return body.accessToken;
    }

    it('prevents table reservations and private events from sharing a confirmed slot', async () => {
      const memberToken = await registerMember('team-bookings@example.com');
      const date = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
      const { body: tables } = await api.get('/api/tables').query({ date, time }).expect(200);
      const table = tables.find((entry) => entry.zone === venue && entry.status === 'available');
      const booking = { tableId: table.id, date, time, partySize: 2 };
      const { body: event } = await api.post('/api/events').auth(memberToken, bearer)
        .send({ venue, date, time, guestCount: 8 }).expect(201);
      const { body: reservation } = await api.post('/api/reservations').auth(memberToken, bearer)
        .send(booking).expect(201);
      const { body: otherReservation } = await api.post('/api/reservations').auth(memberToken, bearer)
        .send({ ...booking, time: '20:00' }).expect(201);
      const eventRoute = '/api/events/' + event.id;
      const statusRoute = '/api/admin/events/' + event.id + '/status';
      const confirm = { status: 'confirmed' };

      await api.patch(eventRoute).auth(memberToken, bearer).send(confirm).expect(403);
      await api.patch(eventRoute).auth(adminToken, bearer).send(confirm).expect(409);
      await api.patch(statusRoute).auth(adminToken, bearer).send(confirm).expect(409);
      await api.delete('/api/reservations/' + reservation.bookingRef).expect(200);
      await api.patch(statusRoute).auth(adminToken, bearer).send(confirm).expect(200);
      await api.patch(eventRoute).auth(adminToken, bearer).send({ time: '20:00' }).expect(409);
      await api.patch('/api/reservations/' + otherReservation.bookingRef).send({ time }).expect(409);

      const { body: updatedTables } = await api.get('/api/tables').query({ date, time }).expect(200);
      expect(updatedTables.filter((entry) => entry.zone === venue).every((entry) => entry.status === 'reserved')).toBe(true);
      await api.post('/api/reservations').auth(memberToken, bearer).send(booking).expect(409);
      await api.patch(statusRoute).auth(adminToken, bearer).send({ status: 'declined' }).expect(200);
      await api.post('/api/reservations').auth(memberToken, bearer).send(booking).expect(201);
    });

    it('clears a deleted member’s contact details from private events', async () => {
      const memberToken = await registerMember('team-privacy@example.com');
      const { body: event } = await api.post('/api/events').auth(memberToken, bearer).send({
        venue, date: '2030-06-01', time, guestCount: 8, specialRequests: 'Please contact me directly',
      }).expect(201);
      expect(event.contactEmail).toBe('team-privacy@example.com');
      await api.delete('/api/users/profile').auth(memberToken, bearer).expect(200);

      const { body: savedEvent } = await api.get('/api/events/' + event.id).auth(adminToken, bearer).expect(200);
      expect(savedEvent).toMatchObject({
        eventRef: event.eventRef, userId: null, contactName: null, contactEmail: null, specialRequests: '',
      });
      await api.delete('/api/events/' + event.id).auth(adminToken, bearer).expect(200);
      expect(app.get(MailService).sendEventCancellation).not.toHaveBeenCalled();
    });

    it('gives a recreated menu slug its own ID and preserves the original favourite', async () => {
      const memberToken = await registerMember('team-favourites@example.com');
      const dish = { name: 'Original dish', slug: 'team-reused-slug', course: 'starter', price: 15 };
      const { body: original } = await api.post('/api/admin/menu').auth(adminToken, bearer).send(dish).expect(201);
      await api.post('/api/menu/favourites').auth(memberToken, bearer).send({ menuItemId: original.id }).expect(201);
      await api.delete('/api/admin/menu/' + original.id).auth(adminToken, bearer).expect(200);

      const { body: replacement } = await api.post('/api/admin/menu').auth(adminToken, bearer)
        .send({ ...dish, name: 'Replacement dish', slug: ' ' + dish.slug + ' ' }).expect(201);
      expect(replacement.slug).toBe(dish.slug);
      expect(replacement.id).not.toBe(original.id);
      const { body: favourites } = await api.get('/api/menu/favourites').auth(memberToken, bearer).expect(200);
      expect(favourites).toEqual([expect.objectContaining({ menuItemId: original.id, menuItem: null })]);
      await api.delete('/api/admin/menu/' + replacement.id).auth(adminToken, bearer).expect(200);
      const { body: menu } = await api.get('/api/menu').expect(200);
      expect(menu.items.some((item) => item.slug === dish.slug)).toBe(false);
    });

    it('uses the same per-unit discount rounding in the menu and orders', async () => {
      const memberToken = await registerMember('team-pricing@example.com');
      const { body: dish } = await api.post('/api/admin/menu').auth(adminToken, bearer).send({
        name: 'Discounted dish', slug: 'team-discounted-dish', course: 'starter', price: 10.05, memberDiscountPercent: 10,
      }).expect(201);
      const { body: menu } = await api.get('/api/menu').expect(200);
      const listed = menu.items.find((item) => item.id === dish.id);
      const { body: order } = await api.post('/api/orders').auth(memberToken, bearer)
        .send({ items: [{ menuItemId: dish.id, quantity: 2 }] }).expect(201);
      expect(listed.memberPrice).toBe(9.04);
      expect(order.finalTotal).toBe(18.08);
    });

    it('allows approval and rejects changes to review ratings through moderation', async () => {
      const review = app.get(InMemoryStoreService).createReview({ bookingRef: 'moderation-fixture', rating: 5 });
      const route = '/api/admin/reviews/' + review.id;
      await api.patch(route).auth(adminToken, bearer).send({ isApproved: true, rating: 6 }).expect(400);
      await api.patch(route).auth(adminToken, bearer).send({ isApproved: null }).expect(400);
      await api.patch(route).auth(adminToken, bearer).send({ isApproved: true }).expect(200);
      const { body: reviews } = await api.get('/api/reviews').expect(200);
      expect(reviews.find((entry) => entry.id === review.id)).toMatchObject({ rating: 5, isApproved: true });
    });
  });
});
