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
const { PrismaService } = require('../src/database/prisma.service');
const { UsersRepository } = require('../src/users/users.repository');
const { AdminService } = require('../src/admin/admin.service');
const { ReviewsService } = require('../src/reviews/reviews.service');
const testDatabase = require('./database');
jest.setTimeout(30000);

describe('NOIR & GOLD API (e2e)', () => {
  let app;
  async function reviewFixture(bookingRef, authorId) {
    await app.get(PrismaService).reservations.create({data:{id:require('node:crypto').randomUUID(),booking_ref:bookingRef,table_id:'table-1',zone:'Entrance',reservation_date:new Date('2020-01-01'),reservation_time:new Date('1970-01-01T19:00Z'),party_size:2,guest_name:'Guest',guest_email:'guest@example.com',status:'cancelled'}});
    return app
      .get(ReviewsService)
      .createReview(
        { bookingRef, rating: 5, guestName: 'Guest', guestEmail: 'guest@example.com' },
        authorId ? { userId: authorId } : null,
      );
  }

  beforeAll(async () => {
    process.env.SAFEPAY_ENVIRONMENT = '';
    process.env.STRIPE_SECRET_KEY = '';
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'e2e-test-secret-key';
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(await testDatabase())
      .overrideProvider(MailService)
      .useValue({
        sendReviewInvite: MailService.prototype.sendReviewInvite,
        _send: jest.fn(),
        sendEventConfirmation: jest.fn(),
        sendEventStatus: jest.fn().mockResolvedValue('accepted'),
        sendWelcome: jest.fn(),
        sendOrderConfirmation: jest.fn(),
        sendReceipt: jest.fn(),
        sendEventCancellation: jest.fn(),
      })
      .compile();

    app = moduleFixture.createNestApplication({ rawBody: true });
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
    await app?.close();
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
    return request(app.getHttpServer()).get('/api/auth/me').expect(401);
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
    const api = request(app.getHttpServer());
    const password = 'LocalTestPassword4!';
    const admin = await app.get(UsersRepository).create({
      email: 'profile-admin@example.com',
      fullName: 'Test Administrator',
      role: 'admin',
      passwordHash: await bcrypt.hash(password, 4),
    });
    const { body: login } = await api
      .post('/api/auth/login')
      .send({ email: admin.email, password })
      .expect(200);

    for (const changes of [[], {}, { fullName: null }, { fullName: '   ' }]) {
      await api
        .patch('/api/users/profile')
        .auth(login.accessToken, { type: 'bearer' })
        .send(changes)
        .expect(400);
    }
    const { body: profile } = await api
      .get('/api/users/profile')
      .auth(login.accessToken, { type: 'bearer' })
      .expect(200);
    expect(profile.fullName).toBe(admin.fullName);
    await api.get('/api/users').auth(login.accessToken, { type: 'bearer' }).expect(200);

    await api.delete('/api/users/profile').auth(login.accessToken, { type: 'bearer' }).expect(200);
    await api.get('/api/users').auth(login.accessToken, { type: 'bearer' }).expect(401);
  });

  it('keeps private review fields out of public responses and clears reviewer details on deletion', async () => {
    const api = request(app.getHttpServer());
    const { body: registration } = await api
      .post('/api/auth/register')
      .send({
        fullName: 'Review Test User',
        email: 'reviews@example.com',
        password: 'LocalTestPassword4!',
      })
      .expect(201);
    const { id } = await reviewFixture('private-booking-reference', registration.user.id);
    await app.get(AdminService).approveReview(id);

    const { body: reviews } = await api.get('/api/reviews').expect(200);
    const review = reviews.find((entry) => entry.id === id);
    expect(review.rating).toBe(5);
    expect(review).not.toHaveProperty('bookingRef');
    expect(review).not.toHaveProperty('guestEmail');
    expect(review).not.toHaveProperty('authorId');

    await api.delete('/api/users/profile').auth(registration.accessToken, { type: 'bearer' }).expect(200);
    expect((await app.get(AdminService).getAllReviews()).find((r) => r.id === id)).toMatchObject({
      authorId: null,
      guestName: null,
      guestEmail: null,
    });
  });

  it('keeps seed data stable and rolls back failed transactions', async () => {
    const db = app.get(PrismaService);
    await db.migrate({});
    expect(await db.restaurant_tables.findMany()).toHaveLength(13);
    await expect(
      db.$transaction(async (client) => {
        await client.restaurant_tables.update({where:{number:1},data:{capacity:99}});
        throw new Error('rollback');
      }),
    ).rejects.toThrow('rollback');
    expect((await db.restaurant_tables.findUnique({where:{number:1}})).capacity).toBe(
      2,
    );
  });

  it('stores the pending deposit and exposes admin totals', async () => {
    const { PaymentsService } = require('../src/payments/payments.service');
    const payments = app.get(PaymentsService);
    const provider = payments._stripe;
    payments._stripe = null;
    try {
      const api = request(app.getHttpServer());
      const { body: owner } = await api
        .post('/api/auth/register')
        .send({ fullName: 'Deposit Guest', email: 'deposit@example.com', password: 'DepositTest12!' })
        .expect(201);
      const { body: event } = await api
        .post('/api/events')
        .auth(owner.accessToken, { type: 'bearer' })
        .send({
          venue: PRIVATE_EVENT_VENUES[0],
          date: '2031-06-01',
          time: '19:00',
          guestCount: 8,
          guestName: 'Guest',
          guestEmail: 'guest@example.com',
        })
        .expect(201);
      const deposit = () => api.post('/api/payments/create-intent')
        .auth(owner.accessToken, { type: 'bearer' }).send({ eventId: event.id });
      await deposit().expect(400);
      const approved = await app.get(AdminService).updateEventStatus(event.id, 'approved');
      expect(approved.status).toBe('approved');
      const { body: intent } = await deposit().expect(200);
      const result = await app
        .get(PrismaService)
        .payments.findUnique({where:{provider_intent_id:intent.paymentIntentId}});
expect(result.status).toBe('pending');
expect(Number(result.amount)).toBe(1200);
      const secret = process.env.STRIPE_WEBHOOK_SECRET;
      process.env.STRIPE_WEBHOOK_SECRET = 'test-only';
      try {
        const payload = JSON.stringify({ id: 'evt_test', type: 'payment_intent.succeeded',
          data: { object: { id: intent.paymentIntentId, amount_received: 120000, currency: 'usd' } } });
        const t = Math.floor(Date.now()/1000);
        const sig = require('node:crypto').createHmac('sha256','test-only').update(t+'.'+payload).digest('hex');
        const deliver = value => api.post('/api/payments/webhook').type('json')
          .set('stripe-signature', 't='+t+',v1='+value).send(payload);
        await deliver('bad').expect(400);
        const read = () => api.get('/api/events/'+event.id).auth(owner.accessToken, {type:'bearer'}).expect(200);
        expect((await read()).body.status).toBe('approved');
        await deliver(sig).expect(200);
        await deliver(sig).expect(200);
        expect((await read()).body).toMatchObject({status:'confirmed',depositPaid:true});
        expect(app.get(MailService).sendReceipt).toHaveBeenCalledTimes(1);
      } finally {
        if (secret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
        else process.env.STRIPE_WEBHOOK_SECRET = secret;
      }
      expect((await app.get(AdminService).getDashboardSummary()).totals.tables).toBe(13);
    } finally {
      payments._stripe = provider;
    }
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
      const admin = await app.get(UsersRepository).create({
        email: 'team-admin@example.com',
        fullName: 'Team Test Administrator',
        role: ROLES.ADMIN,
        passwordHash: await bcrypt.hash(password, 4),
      });
      const { body } = await api.post('/api/auth/login').send({ email: admin.email, password }).expect(200);
      adminToken = body.accessToken;
    });

    async function registerMember(email) {
      const { body } = await api
        .post('/api/auth/register')
        .send({
          fullName: 'Team Test Member',
          email,
          password,
        })
        .expect(201);
      return body.accessToken;
    }

    it('requires login for guest bookings and event requests', async () => {
      await api.post('/api/reservations').send({}).expect(401);
      await api.post('/api/events').send({}).expect(401);
    });

    it('invites the guest once after a completed visit, even if completion is retried', async () => {
      const send = app.get(MailService)._send.mockClear();
      const guestEmail = 'invite@example.com';
      const { body } = await api.post('/api/admin/reservations').auth(adminToken, bearer)
        .send({ guestName: 'Review Guest', guestEmail, source: 'phone', tableId: 'table-1',
          date: '2035-02-02', time: '18:00', partySize: 1 })
        .expect(201);
      const statusUrl = '/api/admin/reservations/' + body.bookingRef + '/status';
      const update = (status) => api.patch(statusUrl).auth(adminToken, bearer).send({ status });
      await update('seated').expect(200);
      expect(send).not.toHaveBeenCalled();
      await update('completed').expect(200);
      await update('completed').expect(400);
      expect(send).toHaveBeenCalledTimes(1);
      expect(send).toHaveBeenCalledWith(expect.objectContaining({
        to: guestEmail, body: expect.stringContaining(body.bookingRef),
      }));
    });

    it('manages manual bookings, filtered lists, reassignment and maintenance', async () => {
      const admin = (req) => req.auth(adminToken, bearer);
      const send = app.get(MailService)._send.mockClear();
      const slot = { date: '2035-02-01', time: '18:00' };
      const url = '/api/admin/reservations';
      const tables = '/api/admin/tables';
      const { body: booking } = await admin(api.post(url))
        .send({ ...slot, tableId: 'table-1', guestName: 'Window Guest', partySize: 1, source: 'walk-in' })
        .expect(201);
      const ref = url + '/' + booking.bookingRef;
      const other = await registerMember('other-person@example.com');
      await api
        .get('/api/reservations/' + booking.bookingRef)
        .auth(other, bearer)
        .expect(404);
      await api.patch(ref).auth(other, bearer).send({ tableId: 'table-2' }).expect(403);
      await admin(api.patch(tables + '/table-2'))
        .send({ isUnderMaintenance: true })
        .expect(200);
      const { body: publicTables } = await api.get('/api/tables').query(slot).expect(200);
      expect(publicTables.some((t) => t.id === 'table-2')).toBe(false);
      await admin(api.patch(ref)).send({ tableId: 'table-2' }).expect(409);
      await admin(api.patch(tables + '/table-2'))
        .send({ isUnderMaintenance: false })
        .expect(200);
      const { body: moved } = await admin(api.patch(ref)).send({ tableId: 'table-2' }).expect(200);
      expect(moved.tableId).toBe('table-2');
      await admin(api.post(url))
        .send({ ...slot, tableId: 'table-1', guestName: 'Another Guest', partySize: 1, source: 'phone' })
        .expect(201);
      const { body: rows } = await admin(api.get(url))
        .query({ date: slot.date, guestName: 'GUEST', sortBy: 'guestName', order: 'asc' })
        .expect(200);
      expect(rows.map((r) => r.guestName)).toEqual(['Another Guest', 'Window Guest']);
      await admin(api.patch(ref + '/status'))
        .send({ status: 'seated' })
        .expect(200);
      await admin(api.get(tables)).expect(200);
      const { body: floor } = await admin(api.get(tables)).query(slot).expect(200);
      expect(floor.find((t) => t.id === 'table-2').status).toBe('occupied');
      await admin(api.patch(ref + '/status'))
        .send({ status: 'completed' })
        .expect(200);
      expect(send).not.toHaveBeenCalled();
    });

    it('stores menu images and promotion banners and serves the original bytes', async () => {
      const admin = (req) => req.auth(adminToken, bearer);
      const bytes = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
        'base64',
      );
      const create = image => admin(api.post('/api/admin/menu')).field('name','Garden Soup')
        .field('price','12.50').field('course','starter').field('tags','vegan').attach('image',image,'soup.png');
      await create(Buffer.from('invalid')).expect(400);
      const {body: soup} = await create(bytes).expect(201);
      expect(soup).toMatchObject({slug:'garden-soup',price:12.5,dietaryTags:['vegan']});
      expect((await api.get(soup.imageUrl).expect(200)).body).toEqual(bytes);
      const { body: promo } = await admin(api.post('/api/admin/promotions'))
        .send({ title: 'Test offer', startDate: '2020-01-01', endDate: '2099-01-01' })
        .expect(201);
      for (const [path, key] of [
        ['menu/menu-starter-1/image', 'imageUrl'],
        ['promotions/' + promo.id + '/banner', 'bannerImageUrl'],
      ]) {
        const target = '/api/admin/' + path;
        await api.post(target).attach('image', bytes, 'test.png').expect(401);
        await admin(api.post(target)).attach('image', Buffer.from('bad'), 'bad.png').expect(400);
        const { body: item } = await admin(api.post(target)).attach('image', bytes, 'test.png').expect(201);
        const response = await api.get(item[key]).expect(200);
        expect(response.body).toEqual(bytes);
        const catalog = await api.get(key === 'imageUrl' ? '/api/menu' : '/api/promotions').expect(200);
        expect(
          (catalog.body.items || catalog.body.promotions).some((entry) => entry[key] === item[key]),
        ).toBe(true);
        const replacement = await admin(api.post(target)).attach('image', bytes, 'new.png').expect(201);
        expect(replacement.body[key]).not.toBe(item[key]);
        await api.get(item[key]).expect(404);
      }
    });

    it('rejects past reservations, event requests, and event approvals', async () => {
      const token = await registerMember('past-bookings@example.com');
      const pastDate = '2020-01-01';
      const futureDate = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);
      await api.post('/api/reservations').auth(token, bearer)
        .send({ tableId: 'table-1', date: pastDate, time, partySize: 2 }).expect(400);
      await api.post('/api/events').auth(token, bearer)
        .send({ venue, date: pastDate, guestCount: 8 }).expect(400);
      const { body: event } = await api.post('/api/events').auth(token, bearer)
        .send({ venue, date: futureDate, time, guestCount: 8 }).expect(201);
      await api.patch('/api/events/' + event.id).auth(token, bearer).send({ date: pastDate }).expect(400);
      await app.get(PrismaService).event_requests.update({
        where: { id: event.id },
        data: { preferred_date: new Date(pastDate) },
      });
      await api.patch('/api/admin/events/' + event.id + '/status').auth(adminToken, bearer)
        .send({ status: 'approved' }).expect(400);
    });

    it('accepts a date-only request and requires a time to hold a slot', async () => {
      const token = await registerMember('date-only@example.com');
      const {body:event} = await api.post('/api/events').auth(token,bearer)
        .send({venue,date:'2032-04-10',guestCount:10,notes:'Outdoor'}).expect(201);
      expect(event).toMatchObject({eventId:event.id,status:'pending',specialRequests:'Outdoor'});
      await api.patch('/api/admin/events/'+event.id+'/status').auth(adminToken,bearer)
        .send({status:'approved'}).expect(400);
      await api.patch('/api/events/'+event.id).auth(adminToken,bearer)
        .send({status:'approved',time}).expect(403);
      await api.patch('/api/events/'+event.id).auth(token,bearer).send({time}).expect(200);
      await api.patch('/api/admin/events/'+event.id+'/status').auth(adminToken,bearer)
        .send({status:'approved'}).expect(200);
    });

    it('prevents table reservations and private events from sharing a confirmed slot', async () => {
      const memberToken = await registerMember('team-bookings@example.com');
      const date = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
      const { body: tables } = await api.get('/api/tables').query({ date, time }).expect(200);
      const table = tables.find((entry) => entry.zone === venue && entry.status === 'available');
      const booking = { tableId: table.id, date, time, partySize: 2, name: 'Dinner Guest', notes: 'Window' };
      const search = partySize => api.get('/api/tables').query({ date, time, partySize });
      await search(0).expect(400);
      expect((await search(table.capacity+1).expect(200)).body.some(t => t.id === table.id)).toBe(false);
      expect((await search(2).expect(200)).body.some(t => t.id === table.id)).toBe(true);
      const { body: event } = await api
        .post('/api/events')
        .auth(memberToken, bearer)
        .send({ venue, date, time, guestCount: 8 })
        .expect(201);
      const { body: reservation } = await api
        .post('/api/reservations')
        .auth(memberToken, bearer)
        .send(booking)
        .expect(201);
      expect(reservation).toMatchObject({guestName:'Dinner Guest', specialRequests:'Window', table:table.number});
      expect((await search(2).expect(200)).body.some(t => t.id === table.id)).toBe(false);
      const { body: otherReservation } = await api
        .post('/api/reservations')
        .auth(memberToken, bearer)
        .send({ ...booking, time: '20:00' })
        .expect(201);
      const eventRoute = '/api/events/' + event.id;
      const statusRoute = '/api/admin/events/' + event.id + '/status';
      const confirm = { status: 'confirmed' };

      await api.patch(eventRoute).auth(memberToken, bearer).send(confirm).expect(403);
      await api.patch(eventRoute).auth(adminToken, bearer).send(confirm).expect(403);
      await api.patch(statusRoute).auth(adminToken, bearer).send(confirm).expect(409);
      await api
        .delete('/api/reservations/' + reservation.bookingRef)
        .auth(memberToken, bearer)
        .expect(200);
      expect((await api.patch(statusRoute).auth(adminToken, bearer).send(confirm).expect(200)).body.status).toBe('approved');
      await api.patch(eventRoute).auth(adminToken, bearer).send({ time: '20:00' }).expect(403);
      await api
        .patch('/api/reservations/' + otherReservation.bookingRef)
        .auth(memberToken, bearer)
        .send({ time })
        .expect(409);

      const { body: updatedTables } = await api.get('/api/tables').query({ date, time }).expect(200);
      expect(
        updatedTables.filter((entry) => entry.zone === venue).every((entry) => entry.status === 'reserved'),
      ).toBe(true);
      await api.post('/api/reservations').auth(memberToken, bearer).send(booking).expect(409);
      await api.patch(statusRoute).auth(adminToken, bearer).send({ status: 'declined' }).expect(409);
      await api.delete(eventRoute).auth(adminToken, bearer).expect(403);
      await api.delete(eventRoute).auth(memberToken, bearer).expect(200);
      await api.post('/api/reservations').auth(memberToken, bearer).send(booking).expect(201);
    });

    it('releases a future confirmed table reservation when its member deletes their account', async () => {
      const memberToken = await registerMember('team-delete-booking@example.com');
      const nextMemberToken = await registerMember('team-rebook@example.com');
      const date = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
      const { body: tables } = await api.get('/api/tables').query({ date, time }).expect(200);
      const table = tables.find((entry) => entry.status === 'available' && entry.capacity >= 2);
      const booking = { tableId: table.id, date, time, partySize: 2 };
      const book = (token) => api.post('/api/reservations').auth(token, bearer).send(booking);

      await book(memberToken).expect(201);
      await book(nextMemberToken).expect(409);
      await api.delete('/api/users/profile').auth(memberToken, bearer).expect(200);
      await book(nextMemberToken).expect(201);
    });

    it('clears a deleted member’s contact details from private events', async () => {
      app.get(MailService).sendEventCancellation.mockClear();
      const memberToken = await registerMember('team-privacy@example.com');
      const { body: event } = await api
        .post('/api/events')
        .auth(memberToken, bearer)
        .send({
          venue,
          date: '2030-06-01',
          time,
          guestCount: 8,
          specialRequests: 'Please contact me directly',
        })
        .expect(201);
      expect(event.contactEmail).toBe('team-privacy@example.com');
      await api.delete('/api/users/profile').auth(memberToken, bearer).expect(200);

      const { body: savedEvent } = await api
        .get('/api/events/' + event.id)
        .auth(adminToken, bearer)
        .expect(200);
      expect(savedEvent).toMatchObject({
        eventRef: event.eventRef,
        userId: null,
        contactName: null,
        contactEmail: null,
        specialRequests: '',
      });
      await api
        .delete('/api/events/' + event.id)
        .auth(adminToken, bearer)
        .expect(403);
      expect(app.get(MailService).sendEventCancellation).not.toHaveBeenCalled();
    });

    it('gives a recreated menu slug its own ID and preserves the original favourite', async () => {
      const memberToken = await registerMember('team-favourites@example.com');
      const dish = { name: 'Original dish', slug: 'team-reused-slug', course: 'starter', price: 15 };
      const { body: original } = await api
        .post('/api/admin/menu')
        .auth(adminToken, bearer)
        .send(dish)
        .expect(201);
      await api
        .post('/api/menu/favourites')
        .auth(memberToken, bearer)
        .send({ menuItemId: original.id })
        .expect(201);
      await api
        .delete('/api/admin/menu/' + original.id)
        .auth(adminToken, bearer)
        .expect(200);

      const { body: replacement } = await api
        .post('/api/admin/menu')
        .auth(adminToken, bearer)
        .send({ ...dish, name: 'Replacement dish', slug: ' ' + dish.slug + ' ' })
        .expect(201);
      expect(replacement.slug).toBe(dish.slug);
      expect(replacement.id).not.toBe(original.id);
      const { body: favourites } = await api
        .get('/api/menu/favourites')
        .auth(memberToken, bearer)
        .expect(200);
      expect(favourites).toEqual([expect.objectContaining({ menuItemId: original.id, menuItem: null })]);
      await api
        .delete('/api/admin/menu/' + replacement.id)
        .auth(adminToken, bearer)
        .expect(200);
      const { body: menu } = await api.get('/api/menu').expect(200);
      expect(menu.items.some((item) => item.slug === dish.slug)).toBe(false);
    });

    it('uses the same per-unit discount rounding in the menu and orders', async () => {
      const memberToken = await registerMember('team-pricing@example.com');
      const { body: dish } = await api
        .post('/api/admin/menu')
        .auth(adminToken, bearer)
        .send({
          name: 'Discounted dish',
          slug: 'team-discounted-dish',
          course: 'starter',
          price: 10.05,
          memberDiscountPercent: 10,
        })
        .expect(201);
      const { body: menu } = await api.get('/api/menu').expect(200);
      const listed = menu.items.find((item) => item.id === dish.id);
      const { body: order } = await api
        .post('/api/orders')
        .auth(memberToken, bearer)
        .send({ items: [{ menuItemId: dish.id, quantity: 2 }] })
        .expect(201);
      expect(listed.memberPrice).toBe(9.04);
      expect(order.finalTotal).toBe(18.08);
      const { body: history } = await api.get('/api/users/bookings').auth(memberToken, bearer).expect(200);
      expect(history.orders[0]).toMatchObject({ id: order.id, items: order.items, finalTotal: 18.08 });
    });

    it('allows approval and rejects changes to review ratings through moderation', async () => {
      const review = await reviewFixture('moderation-fixture');
      const route = '/api/admin/reviews/' + review.id;
      const filter = approved => api.get('/api/admin/reviews').query({approved}).auth(adminToken,bearer);
      await filter('bad').expect(400);
      expect((await filter(false).expect(200)).body.some(r => r.id === review.id)).toBe(true);
      await api.patch(route).auth(adminToken, bearer).send({ isApproved: true, rating: 6 }).expect(400);
      await api.patch(route).auth(adminToken, bearer).send({ isApproved: null }).expect(400);
      await api.patch(route).auth(adminToken, bearer).send({ isApproved: true }).expect(200);
      expect((await filter(false).expect(200)).body.some(r => r.id === review.id)).toBe(false);
      expect((await filter(true).expect(200)).body.some(r => r.id === review.id)).toBe(true);
      const { body: reviews } = await api.get('/api/reviews').expect(200);
      expect(reviews.find((entry) => entry.id === review.id)).toMatchObject({ rating: 5, isApproved: true });
    });
  });
});
