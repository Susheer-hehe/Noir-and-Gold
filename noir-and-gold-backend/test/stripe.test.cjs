const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PaymentsService } = require('../src/payments/payments.service');

test('Stripe uses server deposit terms, reuses intents and rejects mismatched data', async (t) => {
  process.env.STRIPE_SECRET_KEY = 'sk_test_fixture';
  process.env.STRIPE_PUBLISHABLE_KEY = 'pk_test_fixture';
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_fixture';
  const service = new PaymentsService();
  const event = { id: 'e1', paymentStatus: 'pending', depositAmount: 42.25 };
  let prior;
  const db = {
    async query(sql, params) {
      if (sql.includes('INSERT INTO payments')) {
        assert.equal(prior, undefined);
        prior = params[2];
        return;
      }
      return { rows: prior ? [{ provider_intent_id: prior }] : [] };
    },
  };
  const intent = {
    id: 'pi_fixture', amount: 4225, currency: 'usd', metadata: { eventId: 'e1' },
    livemode: false, status: 'requires_payment_method', client_secret: 'fixture',
  };
  const request = t.mock.method(global, 'fetch', async () => Response.json(intent));
  const result = await service.ensureIntent(db, event);
  const [url, options] = request.mock.calls[0].arguments;
  assert.equal(url, 'https://api.stripe.com/v1/payment_intents');
  assert.equal(options.body.get('amount'), '4225');
  assert.equal(options.body.get('payment_method_types[]'), 'card');
  assert.equal(options.headers['Idempotency-Key'], 'deposit-e1');
  assert.equal(result.mode, 'test');
  assert.equal(result.publishableKey, 'pk_test_fixture');
  assert.ok(!JSON.stringify(result).includes('sk_test_fixture'));
  await service.ensureIntent(db, event);
  assert.equal(request.mock.calls[1].arguments[1].method, 'GET');
  intent.amount++;
  await assert.rejects(service.ensureIntent(db, event), /mismatch/);
  intent.amount--;
  intent.status = 'succeeded';
  await assert.rejects(service.ensureIntent(db, event), /already submitted/);
  process.env.STRIPE_PUBLISHABLE_KEY = 'pk_live_fixture';
  await assert.rejects(service.ensureIntent(db, event), /matching keys/);
});
