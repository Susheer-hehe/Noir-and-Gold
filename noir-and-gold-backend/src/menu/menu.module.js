'use strict';

/**
 * MenuModule — Menu catalog & filtering (Member 3)
 *
 * Routes:
 *   GET /api/menu?course=...&tag=...  — public
 */

const { Module } = require('@nestjs/common');
const { StoreModule } = require('../store/store.module');
const { MenuController } = require('./menu.controller');
const { MenuService } = require('./menu.service');

class MenuModule {}

Module({
  imports: [StoreModule],
  controllers: [MenuController],
  providers: [MenuService],
  exports: [MenuService],
})(MenuModule);

module.exports = { MenuModule };
