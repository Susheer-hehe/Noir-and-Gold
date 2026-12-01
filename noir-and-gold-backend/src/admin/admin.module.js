'use strict';

/**
 * AdminModule — Protected admin dashboard (Member 3)
 * All routes are guarded by JwtAuthGuard + RolesGuard('admin').
 */

const { Module } = require('@nestjs/common');
const { EventsModule } = require('../events/events.module');
const { StoreModule } = require('../store/store.module');
const { AdminController } = require('./admin.controller');
const { AdminService } = require('./admin.service');

class AdminModule {}

Module({
  imports: [StoreModule, EventsModule],
  controllers: [AdminController],
  providers: [AdminService],
  exports: [AdminService],
})(AdminModule);

module.exports = { AdminModule };
