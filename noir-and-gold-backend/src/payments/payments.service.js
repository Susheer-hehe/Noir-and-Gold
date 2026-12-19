'use strict';
const { randomUUID, createHmac, timingSafeEqual } = require('node:crypto');
const {
  Injectable,
  BadRequestException,
  ForbiddenException,
  ServiceUnavailableException,
} = require('@nestjs/common');
const { PostgresService } = require('../database/postgres.service');
const { MailService } = require('../mail/mail.service');
const { one } = require('../database/records');

class PaymentsService {
  constructor(db, mail) {
    this.db = db;
    this.mail = mail;
    this._stripe = process.env.STRIPE_SECRET_KEY;
  }

  async stripe(path, fields, key) {
    if (!this._stripe) throw new ServiceUnavailableException('Stripe is unconfigured.');
    try {
      const headers = { Authorization: 'Bearer ' + this._stripe };
      if (key) headers['Idempotency-Key'] = key;
      const res = await fetch('https://api.stripe.com/v1/' + path, {
        method: fields ? 'POST' : 'GET',
        headers,
        signal: AbortSignal.timeout(10000),
        body: fields ? new URLSearchParams(fields) : undefined,
      });
      if (res.ok) return await res.json();
    } catch {}
    throw new ServiceUnavailableException('Stripe request failed. Please retry.');
  }

  createIntent({ eventId, eventRef }, user) {
    return this.db.transaction(async (db) => {
      const event = await one(
        db,
        `SELECT * FROM event_requests WHERE NOT is_deleted AND
        (id::text=$1 OR event_ref=$2) FOR UPDATE`,
        [eventId, eventRef],
      );
      if (
        user?.role !== 'admin' &&
        (event.userId ? user?.userId !== event.userId : event.eventRef !== eventRef)
      )
        throw new ForbiddenException();
      if (event.status !== 'approved') throw new BadRequestException('Admin approval required.');
      return this.ensureIntent(db, event);
    });
  }

  async ensureIntent(db, event) {
    if (event.paymentStatus !== 'pending') throw new BadRequestException('Deposit already processed.');
    const live = Boolean(this._stripe);
    if ((live && !process.env.STRIPE_WEBHOOK_SECRET) || (!live && process.env.NODE_ENV === 'production'))
      throw new ServiceUnavailableException('Configure Stripe and the webhook secret.');
    const { rows } = await db.query(
      `SELECT provider_intent_id FROM payments WHERE event_id=$1
      AND status='pending' AND (left(provider_intent_id,8)='pi_mock_')=$2 ORDER BY created_at DESC LIMIT 1`,
      [event.id, !live],
    );
    const prior = rows[0]?.provider_intent_id;
    const amount = Math.round(event.depositAmount * 100);
    let intent;
    if (live) {
      intent = prior
        ? await this.stripe('payment_intents/' + encodeURIComponent(prior))
        : await this.stripe(
            'payment_intents',
            { amount, currency: 'usd', 'metadata[eventId]': event.id },
            'deposit-' + event.id,
          );
      if (intent.amount !== amount || intent.currency !== 'usd' || !intent.client_secret)
        throw new BadRequestException('Deposit mismatch.');
    } else {
      const id = prior || 'pi_mock_' + randomUUID();
      intent = { id, client_secret: id + '_secret_mock' };
    }
    if (!prior)
      await db.query(
        `INSERT INTO payments(id,event_id,provider_intent_id,amount,status)
      VALUES ($1,$2,$3,$4,'pending')`,
        [randomUUID(), event.id, intent.id, event.depositAmount],
      );
    return {
      clientSecret: intent.client_secret,
      paymentIntentId: intent.id,
      amount: event.depositAmount,
      currency: 'usd',
      eventRef: event.eventRef,
      mode: live ? 'live' : 'mock',
    };
  }

  async refund(db, eventId) {
    const payment = await one(db, "SELECT * FROM payments WHERE event_id=$1 AND status='paid' FOR UPDATE", [
      eventId,
    ]);
    if (payment.refundId) return;
    const refund = await this.stripe(
      'refunds',
      { payment_intent: payment.providerIntentId },
      'refund-' + payment.id,
    );
    if (!['succeeded', 'pending', 'requires_action'].includes(refund.status))
      throw new ServiceUnavailableException('Refund failed.');
    await db.query('UPDATE payments SET refund_id=$2 WHERE id=$1', [payment.id, refund.id]);
    if (refund.status === 'succeeded') await this.setStatus(db, payment.id, eventId, 'refunded');
  }

  async setStatus(db, id, eventId, status) {
    await db.query('UPDATE payments SET status=$2,updated_at=now() WHERE id=$1', [id, status]);
    await db.query('UPDATE event_requests SET payment_status=$2,updated_at=now() WHERE id=$1', [
      eventId,
      status,
    ]);
  }

  async webhook(raw, signature = '') {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    const parts = signature.split(',');
    const t = parts.find((p) => p.startsWith('t='))?.slice(2);
    if (!secret || !Buffer.isBuffer(raw) || !/^\d+$/.test(t) || Math.abs(Date.now() / 1000 - Number(t)) > 300)
      throw new BadRequestException('Invalid webhook timestamp.');
    const digest = createHmac('sha256', secret)
      .update(t + '.')
      .update(raw)
      .digest();
    if (
      !parts.some(
        (p) => /^v1=[a-f0-9]{64}$/.test(p) && timingSafeEqual(digest, Buffer.from(p.slice(3), 'hex')),
      )
    )
      throw new BadRequestException('Invalid signature.');
    const { id, type, data } = JSON.parse(raw.toString());
    const paid = type === 'payment_intent.succeeded';
    if (!paid && type !== 'charge.refunded' && type !== 'refund.updated') return { received: true };
    const obj = data.object;
    const receipt = await this.db.transaction(async (db) => {
      const inserted = await db.query(
        'INSERT INTO stripe_events(id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING id',
        [id],
      );
      if (!inserted.rowCount) return;
      const {
        rows: [row],
      } = await db.query(
        `SELECT e.*,p.id AS payment_id,p.status AS state,p.amount,p.refund_id
        FROM event_requests e JOIN payments p ON p.event_id=e.id WHERE p.provider_intent_id=$1 FOR UPDATE OF e,p`,
        [paid ? obj.id : obj.payment_intent],
      );
      if (!row) throw new BadRequestException('Unknown payment.');
      if (type === 'charge.refunded' && obj.amount_refunded !== obj.amount) return;
      if (type === 'refund.updated' && obj.status !== 'succeeded') {
        if (['failed', 'canceled'].includes(obj.status) && row.refund_id === obj.id) {
          await db.query('UPDATE payments SET refund_id=NULL WHERE id=$1', [row.payment_id]);
          await db.query("UPDATE payments SET status='failed',updated_at=now() WHERE id=$1", [
            row.payment_id,
          ]);
          await db.query("UPDATE event_requests SET payment_status='failed',updated_at=now() WHERE id=$1", [
            row.id,
          ]);
          return { row, status: 'refund failed' };
        }
        return;
      }
      if (
        obj.currency !== 'usd' ||
        (paid ? obj.amount_received : (obj.amount_refunded ?? obj.amount)) !==
          Math.round(Number(row.amount) * 100)
      )
        throw new BadRequestException('Unexpected amount.');
      if (row.state === 'refunded' || (paid && row.state === 'paid')) return;
      let status = paid ? 'paid' : 'refunded';
      await this.setStatus(db, row.payment_id, row.id, status);
      if (paid && row.status === 'approved' && !row.is_deleted) {
        await db.query("UPDATE event_requests SET status='confirmed' WHERE id=$1", [row.id]);
        row.status = 'confirmed';
      } else if (paid) {
        await this.refund(db, row.id);
        status = (await one(db, 'SELECT payment_status FROM event_requests WHERE id=$1', [row.id]))
          .paymentStatus;
      }
      return { row, status };
    });
    if (receipt) this.mail.sendReceipt(receipt.row, receipt.status);
    return { received: true };
  }
}
Injectable()(PaymentsService);
Reflect.defineMetadata('design:paramtypes', [PostgresService, MailService], PaymentsService);
module.exports = { PaymentsService };
