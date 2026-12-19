'use strict';

/**
 * MenuModule — Menu catalog & filtering (Member 3)
 *
 * Routes:
 *   GET /api/menu?course=...&tag=...  — public
 */

const { Module } = require('@nestjs/common');
const { DatabaseModule } = require('../database/database.module');
const { MenuController } = require('./menu.controller');
const { MenuService } = require('./menu.service');

class MenuModule {}

Module({
  imports: [DatabaseModule],
  controllers: [MenuController],
  providers: [MenuService],
  exports: [MenuService],
})(MenuModule);

module.exports = { MenuModule };
