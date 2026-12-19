'use strict';

const { Module } = require('@nestjs/common');
const { DatabaseModule } = require('../database/database.module');
const { MailModule } = require('../mail/mail.module');
const { EventsController } = require('./events.controller');
const { EventsService } = require('./events.service');

class EventsModule {}

Module({
  imports: [require("../payments/payments.module").PaymentsModule, DatabaseModule, MailModule],
  controllers: [EventsController],
  providers: [EventsService],
  exports: [EventsService],
})(EventsModule);

module.exports = { EventsModule };
