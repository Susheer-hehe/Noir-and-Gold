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

  async createIntent(body) {
    return this.paymentsService.createIntent(body);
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

module.exports = { PaymentsController };
