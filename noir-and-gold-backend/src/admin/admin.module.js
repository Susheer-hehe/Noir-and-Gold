'use strict';

/**
 * AdminModule — Protected admin dashboard (Member 3)
 * All routes are guarded by JwtAuthGuard + RolesGuard('admin').
 */

const { Module } = require('@nestjs/common');
const { EventsModule } = require('../events/events.module');
const { DatabaseModule } = require('../database/database.module');
const { ReservationsModule } = require('../reservations/reservations.module');
const { TablesModule } = require('../tables/tables.module');
const { AdminController, CatalogImagesController } = require('./admin.controller');
const { AdminService } = require('./admin.service');

const { PromotionsModule } = require('../promotions/promotions.module');
class AdminModule {}

Module({
  imports: [
    ReservationsModule,
    TablesModule,
    require('../mail/mail.module').MailModule,
    DatabaseModule,
    EventsModule,
    PromotionsModule,
  ],
  controllers: [AdminController, CatalogImagesController],
  providers: [AdminService],
  exports: [AdminService],
})(AdminModule);

module.exports = { AdminModule };
