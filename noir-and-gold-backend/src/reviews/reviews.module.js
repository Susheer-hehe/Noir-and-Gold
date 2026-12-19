'use strict';
const { Module } = require('@nestjs/common');
const { ReviewsController } = require('./reviews.controller');
const { ReviewsService }    = require('./reviews.service');
const { DatabaseModule }       = require('../database/database.module');

class ReviewsModule {}

Module({
  imports:     [DatabaseModule],
  controllers: [ReviewsController],
  providers:   [ReviewsService],
})(ReviewsModule);

module.exports = { ReviewsModule };
