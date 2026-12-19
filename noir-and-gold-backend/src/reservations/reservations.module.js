'use strict';

const { Module } = require('@nestjs/common');
const { DatabaseModule } = require('../database/database.module');
const { TablesModule } = require('../tables/tables.module');
const { ReservationsController } = require('./reservations.controller');
const { ReservationsService } = require('./reservations.service');

class ReservationsModule {}

Module({
  imports: [require("../mail/mail.module").MailModule, DatabaseModule, TablesModule],
  controllers: [ReservationsController],
  providers: [ReservationsService],
  exports: [ReservationsService],
})(ReservationsModule);

module.exports = { ReservationsModule };
