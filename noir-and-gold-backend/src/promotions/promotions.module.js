'use strict';

const { Module } = require('@nestjs/common');
const { StoreModule } = require('../store/store.module');
const { PromotionsController } = require('./promotions.controller');
const { PromotionsService } = require('./promotions.service');

class PromotionsModule {}

Module({
  imports: [StoreModule],
  controllers: [PromotionsController],
  providers: [PromotionsService],
  exports: [PromotionsService],
})(PromotionsModule);

module.exports = { PromotionsModule };
