'use strict';

const { Controller, Get, Res, Post, Body, UseGuards } = require('@nestjs/common');
const { OptionalJwtAuthGuard } = require('../common/guards/optional-jwt-auth.guard');
const { PaymentsService } = require('./payments.service');

class PaymentsController {
  constructor(paymentsService) {
    this.paymentsService = paymentsService;
  }

  async createIntent(body, req) {
    if (body?.checkoutId)
      return this.paymentsService.checkout(body.checkoutId, req.user, body.statusOnly === true);
    if (!body?.eventId && !body?.eventRef) throw new BadRequestException('Event required.');
    return this.paymentsService.createIntent(body, req.user);
  }
  async safepayCheck(body, req) {
    const gateway = this.paymentsService.safepay;
    if (!gateway) throw new BadRequestException('Safepay disabled.');
    const {
      rows: [payment],
    } = await this.paymentsService.db.query(
      'SELECT intent_id FROM online_checkouts WHERE id::text=$1 AND (user_id IS NULL OR user_id=$3) UNION ALL ' +
        'SELECT p.provider_intent_id FROM payments p JOIN event_requests e ON p.event_id=e.id WHERE e.id::text=$2 AND e.user_id=$3',
      [body?.checkoutId, body?.eventId, req.user?.userId],
    );
    if (!payment?.intent_id?.startsWith('track_')) throw new BadRequestException('Unknown Safepay checkout.');
    await gateway.verify(payment.intent_id);
    return { checked: true };
  }

  safepayWebhook(req) {
    const gateway = this.paymentsService.safepay;
    if (!gateway) throw new BadRequestException('Safepay disabled.');
    return gateway.webhook(req.rawBody, req.headers['x-sfpy-signature']);
  }

  safepayReturn(res) {
    res
      .type('html')
      .send(
        '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Noir &amp; Gold</title><body style="background:#151610;color:#efd09b;text-align:center;padding:15vh 5vw;font:22px Georgia"><h1>Noir &amp; Gold</h1><p>Return to your restaurant tab to check the payment status.</p><p>You can close this tab.</p></body>',
      );
  }

  webhook(req) {
    return this.paymentsService.webhook(req.rawBody, req.headers['stripe-signature']);
  }
}

Controller('payments')(PaymentsController);
Reflect.defineMetadata('design:paramtypes', [PaymentsService], PaymentsController);

UseGuards(OptionalJwtAuthGuard)(
  PaymentsController.prototype,
  'createIntent',
  Object.getOwnPropertyDescriptor(PaymentsController.prototype, 'createIntent'),
);
Post('create-intent')(
  PaymentsController.prototype,
  'createIntent',
  Object.getOwnPropertyDescriptor(PaymentsController.prototype, 'createIntent'),
);
Body()(PaymentsController.prototype, 'createIntent', 0);

const { Req, HttpCode, BadRequestException } = require('@nestjs/common');
const p = PaymentsController.prototype;
Req()(p, 'createIntent', 1);
HttpCode(200)(p, 'createIntent', Object.getOwnPropertyDescriptor(p, 'createIntent'));
const handler = Object.getOwnPropertyDescriptor(p, 'webhook');
Post('webhook')(p, 'webhook', handler);
HttpCode(200)(p, 'webhook', handler);
Req()(p, 'webhook', 0);

const verify = Object.getOwnPropertyDescriptor(p, 'safepayCheck');
UseGuards(OptionalJwtAuthGuard)(p, 'safepayCheck', verify);
Post('safepay/check')(p, 'safepayCheck', verify);
Body()(p, 'safepayCheck', 0);
Req()(p, 'safepayCheck', 1);
const hook = Object.getOwnPropertyDescriptor(p, 'safepayWebhook');
Post('safepay/webhook')(p, 'safepayWebhook', hook);
HttpCode(200)(p, 'safepayWebhook', hook);
Req()(p, 'safepayWebhook', 0);
Get('safepay/return')(p, 'safepayReturn', Object.getOwnPropertyDescriptor(p, 'safepayReturn'));
Res()(p, 'safepayReturn', 0);

module.exports = { PaymentsController };
