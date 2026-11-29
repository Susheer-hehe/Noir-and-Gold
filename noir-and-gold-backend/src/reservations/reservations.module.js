'use strict';

const { Module } = require('@nestjs/common');
const { StoreModule } = require('../store/store.module');
const { TablesModule } = require('../tables/tables.module');
const { ReservationsController } = require('./reservations.controller');
const { ReservationsService } = require('./reservations.service');

class ReservationsModule {}

Module({
  imports: [StoreModule, TablesModule],
  controllers: [ReservationsController],
  providers: [ReservationsService],
})(ReservationsModule);

module.exports = { ReservationsModule };
