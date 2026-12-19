'use strict';

const { Module } = require('@nestjs/common');
const { DatabaseModule } = require('../database/database.module');
const { PaymentsController } = require('./payments.controller');
const { PaymentsService } = require('./payments.service');

class PaymentsModule {}

Module({
  imports: [require("../mail/mail.module").MailModule, DatabaseModule],
  controllers: [PaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})(PaymentsModule);

module.exports = { PaymentsModule };
