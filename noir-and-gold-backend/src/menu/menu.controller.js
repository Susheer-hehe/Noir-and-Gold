'use strict';

/**
 * MenuController — Public menu catalog (Member 3)
 *
 * GET /api/menu?course=&tag=
 *   Returns all visible menu items with filtering support.
 *   Both price and memberDiscountPercent are exposed so guests can see
 *   the member perks they would gain by registering.
 */

const {
  Controller,
  Get,
  Query,
} = require('@nestjs/common');

const { MenuService } = require('./menu.service');

class MenuController {
  constructor(menuService) {
    this.menuService = menuService;
  }

  async findAll(query) {
    const course = query.course || undefined;
    const tag = query.tag || undefined;
    const items = await this.menuService.findAll({ course, tag });
    return {
      count: items.length,
      filters: { course: course || null, tag: tag || null },
      items,
    };
  }
}

// Apply decorators
Controller('menu')(MenuController);
Reflect.defineMetadata('design:paramtypes', [MenuService], MenuController);

// Method decorators
Get()(MenuController.prototype, 'findAll', Object.getOwnPropertyDescriptor(MenuController.prototype, 'findAll'));
Query()(MenuController.prototype, 'findAll', 0);

module.exports = { MenuController };
