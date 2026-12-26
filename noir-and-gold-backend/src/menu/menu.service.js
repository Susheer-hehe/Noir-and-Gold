'use strict';

/**
 * MenuService — Menu catalog with filtering (Member 3)
 *
 * GET /api/menu?course=...&tag=...
 *   Returns all non-deleted menu items, optionally filtered by course and/or
 *   dietary tag, showing both price and memberDiscountPercent.
 */

const { Injectable } = require('@nestjs/common');
const { calculateUnitPricing } = require('../common/pricing');
const { PrismaService } = require('../database/prisma.service');

const { list } = require('../database/records');
class MenuService {
  constructor(db) {
    this.db = db;
  }

  /**
   * Return filtered menu items.
   * @param {string} [course]  - starter | main | dessert | beverage
   * @param {string} [tag]     - vegetarian | vegan | gluten-free | halal
   */
  async findAll({ course, tag } = {}) {
    const items = await list(
      this.db.menu_items.findMany({
        where: {
          is_deleted: false,
          is_available: true,
          course,
          dietary_tags: tag ? { array_contains: [tag] } : undefined,
        },
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      }),
    );
    return items.map((item) => {
      const { unitPriceCents, discountPercent, unitSavingsCents } = calculateUnitPricing(
        item.price,
        item.memberDiscountPercent,
      );
      return {
        id: item.id,
        name: item.name,
        slug: item.slug,
        description: item.description,
        imageUrl: item.imageUrl,
        course: item.course,
        price: unitPriceCents / 100,
        memberDiscountPercent: discountPercent,
        memberPrice: (unitPriceCents - unitSavingsCents) / 100,
        dietaryTags: item.dietaryTags,
        isAvailable: item.isAvailable,
      };
    });
  }

  /** Find a single menu item by id (non-deleted). */
  async findOne(id) {
    return (
      await list(this.db.menu_items.findMany({ where: { id, is_deleted: false, is_available: true } }))
    )[0];
  }
}

Injectable()(MenuService);
Reflect.defineMetadata('design:paramtypes', [PrismaService], MenuService);

module.exports = { MenuService };
