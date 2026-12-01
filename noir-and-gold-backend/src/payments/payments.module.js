'use strict';

const { Module } = require('@nestjs/common');
const { StoreModule } = require('../store/store.module');
const { PaymentsController } = require('./payments.controller');
const { PaymentsService } = require('./payments.service');

class PaymentsModule {}

Module({
  imports: [StoreModule],
  controllers: [PaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})(PaymentsModule);

module.exports = { PaymentsModule };
