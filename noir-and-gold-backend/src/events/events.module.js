'use strict';

const { Module } = require('@nestjs/common');
const { StoreModule } = require('../store/store.module');
const { MailModule } = require('../mail/mail.module');
const { EventsController } = require('./events.controller');
const { EventsService } = require('./events.service');

class EventsModule {}

Module({
  imports: [StoreModule, MailModule],
  controllers: [EventsController],
  providers: [EventsService],
  exports: [EventsService],
})(EventsModule);

module.exports = { EventsModule };
