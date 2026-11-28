'use strict';
const { Module } = require('@nestjs/common');
const { ReviewsController } = require('./reviews.controller');
const { ReviewsService }    = require('./reviews.service');
const { StoreModule }       = require('../store/store.module');

class ReviewsModule {}

Module({
  imports:     [StoreModule],
  controllers: [ReviewsController],
  providers:   [ReviewsService],
})(ReviewsModule);

module.exports = { ReviewsModule };
