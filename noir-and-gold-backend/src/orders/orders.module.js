'use strict';

const { Module } = require('@nestjs/common');
const { DatabaseModule } = require('../database/database.module');
const { OrdersController } = require('./orders.controller');
const { OrdersService } = require('./orders.service');

class OrdersModule {}

Module({
  imports: [DatabaseModule],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})(OrdersModule);

module.exports = { OrdersModule };
