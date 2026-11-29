'use strict';

const { Module } = require('@nestjs/common');
const { StoreModule } = require('../store/store.module');
const { OrdersController } = require('./orders.controller');
const { OrdersService } = require('./orders.service');

class OrdersModule {}

Module({
  imports: [StoreModule],
  controllers: [OrdersController],
  providers: [OrdersService],
})(OrdersModule);

module.exports = { OrdersModule };
