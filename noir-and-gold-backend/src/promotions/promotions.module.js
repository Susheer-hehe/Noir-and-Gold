'use strict';

const { Module } = require('@nestjs/common');
const { DatabaseModule } = require('../database/database.module');
const { PromotionsController } = require('./promotions.controller');
const { PromotionsService } = require('./promotions.service');

class PromotionsModule {}

Module({
  imports: [DatabaseModule],
  controllers: [PromotionsController],
  providers: [PromotionsService],
  exports: [PromotionsService],
})(PromotionsModule);

module.exports = { PromotionsModule };
