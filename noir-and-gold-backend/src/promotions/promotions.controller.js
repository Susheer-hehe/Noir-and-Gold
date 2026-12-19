'use strict';

/**
 * PromotionsController — Public seasonal offers (Member 3)
 *
 * GET /api/promotions  — active promotions only (no auth required)
 */

const { Controller, Get } = require('@nestjs/common');
const { PromotionsService } = require('./promotions.service');

class PromotionsController {
  constructor(promotionsService) {
    this.promotionsService = promotionsService;
  }

  async findActive() {
    const promotions = await this.promotionsService.findActive();
    return {
      count: promotions.length,
      promotions,
    };
  }
}

Controller('promotions')(PromotionsController);
Reflect.defineMetadata('design:paramtypes', [PromotionsService], PromotionsController);

Get()(
  PromotionsController.prototype,
  'findActive',
  Object.getOwnPropertyDescriptor(PromotionsController.prototype, 'findActive'),
);

module.exports = { PromotionsController };
