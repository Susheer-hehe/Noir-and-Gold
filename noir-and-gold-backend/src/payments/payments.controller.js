'use strict';

/**
 * PaymentsController — Stripe payment intents (Member 3)
 *
 * POST /api/payments/create-intent
 *   Body: { eventId?: string, eventRef?: string }
 *   Returns a Stripe client_secret (real or mock) for the event deposit.
 */

const { Controller, Post, Body, UseGuards } = require('@nestjs/common');
const { OptionalJwtAuthGuard } = require('../common/guards/optional-jwt-auth.guard');
const { PaymentsService } = require('./payments.service');

class PaymentsController {
  constructor(paymentsService) {
    this.paymentsService = paymentsService;
  }

  async createIntent(body, req) {
    if (!body?.eventId && !body?.eventRef) throw new BadRequestException('Event required.');
    return this.paymentsService.createIntent(body, req.user);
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

module.exports = { PaymentsController };
