'use strict';

const { randomUUID } = require('node:crypto');
const { BadRequestException, ServiceUnavailableException, NotFoundException } = require('@nestjs/common');
const { one } = require('../database/records');

// The random checkout ID also acts as a private receipt token for guest orders.
async function beginCheckout(database, kind, details, user, quote) {
  return database.transaction(async (db) => {
    const cents = Math.round((await quote(db)) * 100);
    if (!Number.isSafeInteger(cents) || cents < 50 || cents > 99999999)
      throw new BadRequestException('This amount cannot be paid by card. Please contact the restaurant.');
    const checkoutId = randomUUID();
    await db.query('INSERT INTO online_checkouts(id,kind,user_id,details,cents) VALUES($1,$2,$3,$4,$5)', [
      checkoutId,
      kind,
      user?.userId,
      details,
      cents,
    ]);
    return { checkoutId, kind, amount: cents / 100 };
  });
}

async function checkout(service, id, user, statusOnly) {
  if (typeof id !== 'string' || !/^[a-f0-9-]{36}$/.test(id)) throw new BadRequestException();
  return service.db.transaction(async (db) => {
    const row = await one(db, 'SELECT * FROM online_checkouts WHERE id::text=$1 FOR UPDATE', [id]);
    if (row.userId && row.userId !== user?.userId) throw new NotFoundException();
    const summary = { status: row.status, reference: row.reference, amount: row.cents / 100 };
    if (statusOnly || row.status !== 'pending') return summary;
    if (service.safepay && !row.intentId?.startsWith('pi_')) return service.safepay.start(db, row);
    const mode = service._stripe?.match(/^(?:sk|rk)_(test|live)_/)?.[1];
    const publishableKey = process.env.STRIPE_PUBLISHABLE_KEY;
    if (
      !mode ||
      !publishableKey?.startsWith('pk_' + mode + '_') ||
      !process.env.STRIPE_WEBHOOK_SECRET?.startsWith('whsec_')
    )
      throw new ServiceUnavailableException('Stripe checkout is not configured.');
    const intent = row.intentId
      ? await service.stripe('payment_intents/' + encodeURIComponent(row.intentId))
      : await service.stripe(
          'payment_intents',
          {
            amount: row.cents,
            currency: 'usd',
            'payment_method_types[]': 'card',
            'metadata[checkoutId]': id,
          },
          'checkout-' + id,
        );
    if (
      intent.amount !== row.cents ||
      intent.currency !== 'usd' ||
      intent.metadata?.checkoutId !== id ||
      intent.livemode !== (mode === 'live')
    )
      throw new BadRequestException('Checkout mismatch.');
    if (!row.intentId)
      await db.query('UPDATE online_checkouts SET intent_id=$2 WHERE id=$1', [id, intent.id]);
    if (['succeeded', 'processing'].includes(intent.status)) return { ...summary, status: 'processing' };
    if (!intent.client_secret || intent.status === 'canceled')
      throw new BadRequestException('Checkout closed.');
    return { ...summary, mode, publishableKey, clientSecret: intent.client_secret };
  });
}

// Called inside the signed webhook transaction, after Stripe event deduplication.
async function settle(service, db, type, obj) {
  const paid = type === 'payment_intent.succeeded';
  const {
    rows: [row],
  } = await db.query('SELECT * FROM online_checkouts WHERE intent_id=$1 FOR UPDATE', [
    paid ? obj.id : obj.payment_intent,
  ]);
  if (!row) return null;
  const update = (status, reference = null) =>
    db.query(
      "UPDATE online_checkouts SET status=$2, reference=coalesce($3,reference), details='{}' WHERE id=$1",
      [row.id, status, reference],
    );
  if (!paid) {
    if (obj.currency !== 'usd' || (obj.amount_refunded ?? obj.amount) !== row.cents) return {};
    if (type === 'charge.refunded' || obj.status === 'succeeded') await update('refunded');
    else if (['failed', 'canceled'].includes(obj.status)) await update('refund_failed');
    return {};
  }
  if (row.status !== 'pending') return {};
  if (obj.amount_received !== row.cents || obj.currency !== 'usd' || obj.metadata?.checkoutId !== row.id)
    throw new BadRequestException('Unexpected payment.');
  return fulfill(service, db, row, async () => {
    const refund = await service.stripe('refunds', { payment_intent: obj.id }, 'refund-' + row.id);
    return refund.status === 'succeeded' ? 'refunded' : 'refunding';
  });
}

async function fulfill(service, db, row, refund) {
  const update = (status, reference = null) =>
    db.query("UPDATE online_checkouts SET status=$2,reference=$3,details='{}' WHERE id=$1", [
      row.id,
      status,
      reference,
    ]);
  const user = row.user_id ? { userId: row.user_id } : null;
  const booking = row.kind === 'reservations';
  const create = (quote) =>
    booking
      ? service.reservations.book(db, row.details, user, quote)
      : service.orders.placeOrder(db, row.details, user, quote);
  await db.query('SAVEPOINT fulfillment');
  try {
    if (Math.round((await create(true)) * 100) !== row.cents) throw new BadRequestException('Price changed.');
    const result = await create(false);
    await update('paid', booking ? result.bookingRef : result.id);
    return booking ? { booking: result } : {};
  } catch (error) {
    if (![400, 404, 409].includes(error.getStatus?.())) throw error;
    await db.query('ROLLBACK TO SAVEPOINT fulfillment');
    await update(await refund());
    return {};
  }
}

module.exports = { beginCheckout, checkout, settle, fulfill };
