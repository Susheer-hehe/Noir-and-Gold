'use strict';
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { Client } = require('pg');
require('dotenv').config();
async function main() {
  const url = new URL(process.env.DATABASE_URL);
  assert.equal(url.hostname, '127.0.0.1');
  const db = new Client({ connectionString: url.href });
  await db.connect();
  const schema = 'http_' + randomBytes(12).toString('hex');
  await db.query('CREATE SCHEMA ' + schema);
  let app;
  try {
    url.searchParams.set('options', '-c search_path=' + schema);
    const password = randomBytes(16).toString('hex') + 'Z9!';
    Object.assign(process.env, {
      DATABASE_URL: url.href,
      ADMIN_EMAIL: 'admin@example.com',
      ADMIN_PASSWORD: password,
      NODE_ENV: 'test',
      SEED_DEMO_USERS: 'false',
      STRIPE_SECRET_KEY: '',
      SENDGRID_API_KEY: '',
      JWT_SECRET: randomBytes(32).toString('hex'),
    });
    const { bootstrap } = require('../src/main');
    app = await bootstrap(0, '127.0.0.1');
    const base = (await app.getUrl()) + '/api/';
    let token, admin;
    const checked = new Set();
    async function call(method, path, body, auth = path.startsWith('admin/') ? admin : token, expected) {
      const res = await fetch(base + path, {
        method,
        headers: { 'content-type': 'application/json', ...(auth ? { authorization: 'Bearer ' + auth } : {}) },
        body: body && JSON.stringify(body),
      });
      const json = await res.json();
      const label = method + ' ' + path.split('?')[0].replace(/NG-[0-9A-F]+/g, ':bookingRef');
      if (expected) {
        assert.equal(res.status, expected, label);
        return;
      }
      assert.ok(
        res.ok && json.success && json.data != null,
        label + ' returned ' + res.status + ' ' + (json.message || ''),
      );
      checked.add(label);
      return json.data;
    }
    const get = (path, auth) => call('GET', path, undefined, auth);
    const post = (path, body) => call('POST', path, body);
    const patch = (path, body) => call('PATCH', path, body);
    const del = (path) => call('DELETE', path);
    await get('health');
    admin = (await post('auth/login', { email: process.env.ADMIN_EMAIL, password })).accessToken;
    token = (await post('auth/register', { fullName: 'HTTP Member', email: 'member@example.com', password }))
      .accessToken;
    await get('auth/me');
    await post('auth/change-password', { currentPassword: password, newPassword: password + 'X' });
    await get('users', admin);
    await get('users/profile');
    await patch('users/profile', { fullName: 'HTTP Updated' });
    await call('GET', 'admin/dashboard', undefined, token, 403);
    for (const name of [
      'dashboard',
      'tables',
      'staff',
      'menu',
      'promotions',
      'reservations',
      'events',
      'orders',
      'reviews',
    ])
      await get('admin/' + name);
    const date = new Date(Date.now() + 864000000).toISOString().slice(0, 10);
    const time = '19:00';
    const tables = await get('tables?date=' + date + '&time=' + time);
    assert.equal(tables.length, 13);
    for (const [name, create, update] of [
      ['tables', { number: 81, capacity: 2, zone: tables[0].zone }, { capacity: 4 }],
      ['staff', { fullName: 'Test Staff', role: 'chef' }, { fullName: 'Updated Staff' }],
      ['menu', { name: 'Soup', slug: 'http-soup', course: 'starter', price: 15 }, { price: 17 }],
      ['promotions', { title: 'Lunch', startDate: '2025-01-01', endDate: date }, { title: 'Dinner' }],
    ]) {
      const path = 'admin/' + name;
      const entry = await post(path, create);
      const item = path + '/' + entry.id;
      const changed = await patch(item, update);
      for (const key in update) assert.equal(changed[key], update[key]);
      if (name === 'promotions') {
        assert.ok((await get('promotions')).promotions.some((p) => p.id === entry.id));
        await patch(item + '/archive', {});
      }
      await del(item);
    }
    const menuItemId = 'menu-starter-1';
    assert.ok((await get('menu')).items.some((m) => m.id === menuItemId));
    await post('menu/favourites', { menuItemId });
    await get('menu/favourites');
    await patch('menu/favourites/' + menuItemId, { note: 'Nice' });
    await del('menu/favourites/' + menuItemId);
    const booking = { tableId: tables[0].id, date, time, partySize: 2 };
    const { bookingRef } = await post('reservations', booking);
    await call('POST', 'reservations', booking, token, 409);
    const route = 'reservations/' + bookingRef;
    assert.equal((await get(route)).date, date);
    await patch(route, { specialRequests: 'Window' });
    await del(route);
    const next = await post('reservations', booking);
    await patch('admin/reservations/' + next.bookingRef + '/status', { status: 'seated' });
    await patch('admin/reservations/' + next.bookingRef + '/status', { status: 'completed' });
    const review = await post('reviews', { bookingRef: next.bookingRef, rating: 5 });
    await patch('admin/reviews/' + review.id, { isApproved: true });
    assert.ok((await get('reviews')).some((r) => r.id === review.id));
    await del('admin/reviews/' + review.id);
    const order = await post('orders', { items: [{ menuItemId, quantity: 2 }] });
    assert.equal(order.finalTotal, 47.6);
    await patch('admin/orders/' + order.id + '/status', { status: 'preparing' });
    assert.equal((await get('users/bookings')).orders[0].status, 'preparing');
    const event = await post('events', { venue: 'Skyline Terrace', date, time, guestCount: 10 });
    await get('events');
    await get('events/' + event.id);
    await patch('events/' + event.id, { guestCount: 12 });
    await patch('admin/events/' + event.id + '/status', { status: 'confirmed' });
    const intent = await post('payments/create-intent', { eventId: event.id });
    assert.equal(intent.mode, 'mock');
    assert.equal(intent.amount, 1440);
    await del('events/' + event.id);
    await del('users/profile');
    await call('GET', 'auth/me', undefined, token, 401);
    assert.equal(checked.size, 57);
    console.log('Passed 57 HTTP routes and 401, 403, 409 checks.');
  } finally {
    await app?.close();
    await db.query('DROP SCHEMA ' + schema + ' CASCADE');
    await db.end();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
