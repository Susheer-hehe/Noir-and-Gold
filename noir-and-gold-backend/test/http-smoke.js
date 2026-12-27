'use strict';
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const {PrismaClient}=require('@prisma/client');const {PrismaPg}=require('@prisma/adapter-pg');
require('dotenv').config();
async function main() {
  const url = new URL(process.env.DATABASE_URL);
  assert.equal(url.hostname, '127.0.0.1');
  const db = new PrismaClient({adapter:new PrismaPg({connectionString:url.href})});
  await db.$connect();
  const schema = 'http_' + randomBytes(12).toString('hex');
  await db.$executeRawUnsafe('CREATE SCHEMA ' + schema);
  let app;
  try {
    url.searchParams.set('schema',schema);
    const password = randomBytes(16).toString('hex') + 'Z9!';
    Object.assign(process.env, {
      DATABASE_URL: url.href,
      ADMIN_EMAIL: 'admin@example.com',
      ADMIN_PASSWORD: password,
      NODE_ENV: 'test',
      SEED_DEMO_USERS: 'false',
      SAFEPAY_ENVIRONMENT: '',
      STRIPE_SECRET_KEY: '',
      EMAILJS_PRIVATE_KEY: '',
      JWT_SECRET: randomBytes(32).toString('hex'),
    });
    const { bootstrap } = require('../src/main');
    app = await bootstrap(0, '127.0.0.1');
    const notifications = [];
    const mail = app.get(require('../src/mail/mail.service').MailService);
    mail._send = (message) => {
      notifications.push(message);
      return 'accepted';
    };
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
      const label = method + ' ' + path.split('?')[0].replace(/events\/[a-f0-9-]{36}/g,'events/:id').replace(/NG-[0-9A-F]+/g, ':bookingRef');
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
    const updatedFavourite = await patch('menu/favourites/' + menuItemId, { note: 'Nice' });
    assert.equal(updatedFavourite.note, 'Nice');
    assert.equal((await get('menu/favourites'))[0].menuItemId, menuItemId);
    await del('menu/favourites/' + menuItemId);
    assert.deepEqual(await get('menu/favourites'), []);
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
    await call('PATCH', 'events/' + event.id, { guestCount: 12 }, admin, 403);
    await call('DELETE', 'events/' + event.id, undefined, admin, 403);
    await call('PATCH', 'admin/events/' + event.id + '/status', { status: 'withdrawn' }, admin, 400);
    await patch('events/' + event.id, { guestCount: 12 });
    await patch('admin/events/' + event.id + '/status', { status: 'confirmed' });
    const intent = await post('payments/create-intent', { eventId: event.id });
    assert.equal(intent.mode, 'mock');
    assert.equal(intent.amount, 1440);
    await del('events/' + event.id);
    // Exercise real HTTP, signature validation and PostgreSQL with only Stripe's network boundary stubbed.
    const { PaymentsService } = require('../src/payments/payments.service');
    const payments = app.get(PaymentsService);
    process.env.STRIPE_SECRET_KEY = payments._stripe = 'sk_test_fixture';
    process.env.STRIPE_PUBLISHABLE_KEY = 'pk_test_fixture';
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_fixture';
    const intents = new Map();
    payments.stripe = async (path, body) => {
      if (path === 'refunds') return { status: 'succeeded' };
      if (!body) return intents.get(path.split('/')[1]);
      const result = { id: 'pi_' + intents.size, status: 'requires_payment_method', amount: body.amount,
        metadata: { checkoutId: body['metadata[checkoutId]'] }, currency: 'usd',
        livemode: false, client_secret: 'mocked_secret' };
      intents.set(result.id, result);
      return result;
    };
    async function complete(draft, expected) {
      const { checkoutId } = draft;
      const path = 'payments/create-intent';
      const prepared = await post(path, { checkoutId });
      assert.equal(prepared.amount, expected);
      const again = await post(path, { checkoutId });
      assert.equal(again.status, 'pending');
      const intent = [...intents.values()].find(v => v.metadata.checkoutId === checkoutId);
      assert.equal(intent.amount, Math.round(expected * 100));
      const payload = JSON.stringify({id:'evt_' + checkoutId, type:'payment_intent.succeeded',
        data:{object:{...intent,amount_received:intent.amount}}});
      const ts = Math.floor(Date.now()/1000);
      const sig = require('node:crypto').createHmac('sha256','whsec_fixture').update(ts+'.'+payload).digest('hex');
      for (let i=0;i<2;i++) {
        const response = await fetch(base+'payments/webhook', {method:'POST',body:payload,
          headers:{'content-type':'application/json','stripe-signature':'t='+ts+',v1='+sig}});
        assert.equal(response.status,200,await response.text());
      }
      return post(path, {checkoutId,statusOnly:true});
    }
    const slot = {...booking, time:'20:15'};
    const draft = await post('reservations', slot);
    const competitor = await post('reservations', slot);
    const basket = await post('orders', {items:[{menuItemId,quantity:2}]});
    const simulate = 'payments/test-checkout';
    const adminPost = (path, body) => call('POST', path, body, admin);
    await call('POST', simulate, draft, null, 401);
    await call('POST', simulate, draft, token, 403);
    await call('POST', simulate, draft, admin, 404);
    const tableTest = await adminPost('reservations', slot);
    const mealTest = await adminPost('orders', {items:[{menuItemId,quantity:2}]});
    process.env.NODE_ENV = 'production';
    await call('POST', simulate, tableTest, admin, 403);
    process.env.NODE_ENV = 'test';
    const mailCount = notifications.length;
    const history = await get('users/bookings', admin);
    for (const input of [tableTest, mealTest]) {
      const choice = await adminPost('payments/create-intent', {...input,offerTest:true});
      assert.equal(choice.mode, 'admin-choice');
      const result = await adminPost(simulate, input);
      assert.equal(result.status, 'simulated');
      assert.equal(result.emailStatus, 'accepted');
      assert.equal(notifications.at(-1).to, process.env.ADMIN_EMAIL);
      assert.ok(notifications.at(-1).subject.includes(result.reference));
      assert.equal(result.amount, input.amount);
      assert.match(result.reference, /^TEST-/);
      assert.equal((await adminPost('payments/create-intent', {...input,statusOnly:true})).status,'pending');
    }
    assert.deepEqual(await get('users/bookings', admin), history);
    assert.equal(notifications.length, mailCount + 2);
    assert.equal(intents.size, 0);
    const before = await get('users/bookings');
    assert.equal(before.orders.length,1);
    assert.equal(before.reservations.some(r=>r.time===slot.time),false);
    const amount = Math.round(tables[0].minimumSpend*20)/100;
    assert.equal((await complete(draft,amount)).status,'paid');
    assert.equal((await complete(competitor,amount)).status,'refunded');
    assert.equal((await complete(basket,47.6)).status,'paid');
    const after = await get('users/bookings');
    assert.equal(after.orders.length,2);
    assert.equal(after.reservations.length,before.reservations.length+1);
    console.log('Checkout, webhook replay, conflict refund and admin permissions passed.');
    const { Safepay } = require('../src/payments/safepay');
    payments.safepay = new Safepay(payments, { SAFEPAY_ENVIRONMENT:'sandbox', SAFEPAY_API_KEY:'sec_fixture',
      SAFEPAY_SECRET_KEY:'private_fixture', SAFEPAY_WEBHOOK_SECRET:'webhook_fixture' });
    const trackers = new Map();
    payments.safepay.request = async (path,body) => {
      if (path === '/client/passport/v1/token') return 'short_lived';
      if (path === '/order/payments/v3/') {
        const tracker = {token:'track_' + trackers.size, state:'TRACKER_STARTED',client:body.merchant_api_key,
          environment:'sandbox',mode:body.mode,purchase_totals:{quote_amount:{currency:body.currency,amount:body.amount}}};
        trackers.set(tracker.token,tracker);
        return {tracker};
      }
      return {tracker:trackers.get(path.split('/').pop())};
    };
    const event2 = await post('events',{venue:'Skyline Terrace',date,time:'21:30',guestCount:10});
    const own = await adminPost('events',{venue:'Skyline Terrace',date,time:'22:30',guestCount:10});
    await call('POST', simulate, {eventId:own.id}, admin, 409);
    await patch('admin/events/'+own.id+'/status',{status:'approved'});
    const testDeposit = await adminPost(simulate, {eventId:own.id});
    assert.equal(testDeposit.status, 'simulated');
    assert.equal(notifications.at(-1).subject, '[TEST] Event deposit · ' + testDeposit.reference);
    assert.equal((await get('events/'+own.id,admin)).paymentStatus,'pending');
    assert.equal(await payments.db.payments.count({where:{event_id:own.id}}),0);
    const approval = await patch('admin/events/'+event2.id+'/status',{status:'approved'});
    assert.equal(approval.emailStatus, 'accepted');
    const automatic = notifications.filter(m => m.subject === 'Private event approved' && m.body.includes(event2.eventRef));
    assert.equal(automatic.length, 1);
    assert.equal(automatic[0].to, 'member@example.com');
    const resend = 'admin/events/'+event2.id+'/resend-approval';
    await call('POST', resend, undefined, token, 403);
    assert.equal((await post(resend)).emailStatus, 'accepted');
    assert.equal(notifications.at(-1).subject, 'Private event approved');
    assert.equal(notifications.at(-1).to, 'member@example.com');
    const dinner = await post('reservations',{...booking,time:'21:00'});
    const meal = await post('orders',{items:[{menuItemId,quantity:2}]});
    for (const input of [{checkoutId:dinner.checkoutId},{checkoutId:meal.checkoutId},{eventId:event2.id}]) {
      const intent = await post('payments/create-intent',input);
      assert.equal(intent.provider,'safepay');
      assert.equal(new URL(intent.checkoutUrl).hostname,'sandbox.api.getsafepay.com');
      assert.equal((await post('payments/create-intent',input)).tracker,intent.tracker);
      const tracker = trackers.get(intent.tracker);
      assert.equal(tracker.purchase_totals.quote_amount.amount,Math.round(intent.amount*100));
      const payload = JSON.stringify({data:{tracker:intent.tracker,state:'TRACKER_ENDED'}});
      const sig = require('node:crypto').createHmac('sha512','webhook_fixture').update(payload).digest('hex');
      const deliver = signature => fetch(base+'payments/safepay/webhook',{method:'POST',body:payload,
        headers:{'content-type':'application/json','x-sfpy-signature':signature}});
      assert.equal((await deliver('bad')).status,400);
      assert.equal((await deliver(sig)).status,200);
      tracker.state='TRACKER_ENDED';
      tracker.purchase_totals.quote_amount.amount++;
      assert.equal((await deliver(sig)).status,400);
      tracker.purchase_totals.quote_amount.amount--;
      if (input.eventId) assert.equal((await deliver(sig)).status,200);
      await post('payments/safepay/check',input);
      assert.equal((await deliver(sig)).status,200);
      if (input.checkoutId) assert.equal((await post('payments/create-intent',{...input,statusOnly:true})).status,'paid');
      else assert.equal((await get('events/'+event2.id)).status,'confirmed');
    }
    const finalHistory = await get('users/bookings');
    assert.equal(finalHistory.orders.length,after.orders.length+1);
    assert.equal(finalHistory.reservations.length,after.reservations.length+1);
    console.log('Safepay sandbox simulation passed.');
    await del('users/profile');
    await call('GET', 'auth/me', undefined, token, 401);
    assert.equal(notifications.filter(m => m.subject === 'Welcome to Noir & Gold').length, 1);
    assert.equal(notifications.filter(m => m.subject === 'Order confirmed - Noir & Gold').length, 2);
    const paidBookings = notifications.filter(m =>
      m.subject.includes('Table Reservation Confirmed') && m.body.includes('Deposit paid: USD'));
    assert.equal(paidBookings.length, 2);
    assert.equal(new Set(paidBookings.map(m => m.subject)).size, 2);
    assert.equal(notifications.filter(m => m.subject === 'Event confirmed - deposit paid').length, 1);
    assert.equal(checked.size, 60);
    console.log('Passed 60 HTTP routes and 401, 403, 409 checks.');
  } finally {
    await app?.close();
    await db.$executeRawUnsafe('DROP SCHEMA ' + schema + ' CASCADE');
    await db.$disconnect();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
