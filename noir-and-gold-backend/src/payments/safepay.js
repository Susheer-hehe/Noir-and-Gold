'use strict';

const { createHmac, timingSafeEqual, randomUUID } = require('node:crypto');
const { BadRequestException, ServiceUnavailableException, ConflictException } = require('@nestjs/common');
const { fulfill } = require('./checkout');

const origin = 'https://sandbox.api.getsafepay.com';
const validToken = (token) => typeof token === 'string' && /^track_[a-zA-Z0-9_-]{1,150}$/.test(token);

class Safepay {
  constructor(service, env = process.env) {
    this.service = service;
    this.key = env.SAFEPAY_API_KEY;
    this.secret = env.SAFEPAY_SECRET_KEY;
    this.signingKey = env.SAFEPAY_WEBHOOK_SECRET;
    this.environment = env.SAFEPAY_ENVIRONMENT;
    this.returnUrl = new URL(
      '/api/payments/safepay/return',
      env.SAFEPAY_RETURN_ORIGIN || 'http://127.0.0.1:' + (env.PORT || 3000),
    ).href;
  }

  async request(path, body) {
    if (this.environment !== 'sandbox' || !this.key || !this.secret || !this.signingKey)
      throw new ServiceUnavailableException('Check your Safepay sandbox configuration.');
    let response;
    try {
      response = await fetch(origin + path, {
        method: body ? 'POST' : 'GET',
        redirect: 'error',
        signal: AbortSignal.timeout(6500),
        headers: { 'Content-Type': 'application/json', 'X-SFPY-MERCHANT-SECRET': this.secret },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new ServiceUnavailableException(
        'The server cannot reach Safepay. Check the server connection and retry.',
      );
    }
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.data)
      throw new ServiceUnavailableException(
        [401, 403].includes(response.status)
          ? 'Check the Safepay sandbox credentials.'
          : 'Safepay could not process this request. Try again.',
      );
    return result.data;
  }

  async start(db, row, event = false) {
    const amount = event ? Math.round(row.depositAmount * 100) : row.cents;
    let token = row.intentId;
    if (event) {
      const { rows } = await db.query(
        "SELECT provider_intent_id FROM payments WHERE event_id=$1 AND status='pending' AND left(provider_intent_id,8)<>'pi_mock_' ORDER BY created_at DESC LIMIT 1",
        [row.id],
      );
      token = rows[0]?.provider_intent_id;
    }
    if (token && !validToken(token))
      throw new ConflictException('This payment was started with another gateway.');
    if (!token) {
      const { tracker } = await this.request('/order/payments/v3/', {
        merchant_api_key: this.key,
        intent: 'CYBERSOURCE',
        mode: 'payment',
        currency: 'USD',
        amount,
        order_id: row.id,
      });
      token = tracker?.token;
      if (!validToken(token))
        throw new ServiceUnavailableException('Safepay did not return a payment tracker.');
      if (event)
        await db.query(
          "INSERT INTO payments(id,event_id,provider_intent_id,amount,status) VALUES ($1,$2,$3,$4,'pending')",
          [randomUUID(), row.id, token, row.depositAmount],
        );
      else await db.query('UPDATE online_checkouts SET intent_id=$2 WHERE id=$1', [row.id, token]);
    }
    const passport = await this.request('/client/passport/v1/token', {});
    if (typeof passport !== 'string')
      throw new ServiceUnavailableException('Safepay checkout could not open.');
    const url = new URL('/embedded/', origin);
    url.search = new URLSearchParams({
      environment: 'sandbox',
      tracker: token,
      tbt: passport,
      source: 'hosted',
      redirect_url: this.returnUrl,
      cancel_url: this.returnUrl + '?cancelled=1',
    });
    return {
      provider: 'safepay',
      mode: 'test',
      amount: amount / 100,
      currency: 'usd',
      eventRef: row.eventRef,
      checkoutUrl: url.href,
      tracker: token,
    };
  }

  async webhook(raw, signature) {
    if (!this.signingKey || !Buffer.isBuffer(raw) || !/^[a-f0-9]{128}$/i.test(signature || ''))
      throw new BadRequestException('Invalid Safepay signature.');
    const body = JSON.parse(raw.toString());
    const valid = [raw, JSON.stringify(body)].some((input) =>
      timingSafeEqual(
        createHmac('sha512', this.signingKey).update(input).digest(),
        Buffer.from(signature, 'hex'),
      ),
    );
    if (!valid) throw new BadRequestException('Invalid Safepay signature.');
    if (validToken(body.data?.tracker)) await this.verify(body.data.tracker);
    return { received: true };
  }

  // The browser and webhooks can request a check. Only the merchant API can confirm a payment.
  async verify(token) {
    if (!validToken(token)) throw new BadRequestException('Invalid Safepay tracker.');
    const { tracker } = await this.request('/reporter/api/v1/payments/' + token);
    if (
      tracker?.token !== token ||
      tracker.environment !== 'sandbox' ||
      tracker.client !== this.key ||
      tracker.mode !== 'payment'
    )
      throw new BadRequestException('Unexpected Safepay tracker.');
    if (!['TRACKER_ENDED', 'TRACKER_REFUNDED'].includes(tracker.state)) return;
    const quote = tracker.purchase_totals?.quote_amount;
    const refunded = tracker.state === 'TRACKER_REFUNDED';
    const service = this.service;
    const receipt = await service.db.transaction(async (db) => {
      const {
        rows: [cart],
      } = await db.query('SELECT * FROM online_checkouts WHERE intent_id=$1 FOR UPDATE', [token]);
      if (cart) {
        checkAmount(quote, cart.cents);
        if (refunded)
          await db.query("UPDATE online_checkouts SET status='refunded',details='{}' WHERE id=$1", [cart.id]);
        else if (cart.status === 'pending') return fulfill(service, db, cart, async () => 'refund_required');
        return;
      }
      const {
        rows: [event],
      } = await db.query(
        'SELECT e.*,p.id AS payment_id,p.amount,p.status AS state FROM payments p JOIN event_requests e ON p.event_id=e.id WHERE p.provider_intent_id=$1 FOR UPDATE OF e,p',
        [token],
      );
      if (!event || event.state === 'refunded' || (!refunded && event.state !== 'pending')) return;
      checkAmount(quote, Math.round(Number(event.amount) * 100));
      const status = refunded ? 'refunded' : 'paid';
      await service.setStatus(db, event.payment_id, event.id, status);
      if (!refunded && (event.status !== 'approved' || event.is_deleted)) {
        await service.setStatus(db, event.payment_id, event.id, 'failed');
        return { row: event, status: 'refund required' };
      }
      if (!refunded) {
        await db.query("UPDATE event_requests SET status='confirmed' WHERE id=$1", [event.id]);
        event.status = 'confirmed';
      }
      return { row: event, status };
    });
    if (receipt?.booking) await service.mail.sendReservationConfirmation?.(receipt.booking);
    if (receipt?.row) service.mail.sendReceipt(receipt.row, receipt.status);
  }
}

function checkAmount(quote, cents) {
  if (quote?.currency !== 'USD' || quote.amount !== cents)
    throw new BadRequestException('Payment amount mismatch.');
}

module.exports = { Safepay };
