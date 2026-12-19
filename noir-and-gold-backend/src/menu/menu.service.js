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
const { PostgresService } = require('../database/postgres.service');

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
      this.db,
      `SELECT * FROM menu_items WHERE NOT is_deleted AND is_available
      AND ($1::text IS NULL OR course=$1) AND ($2::text IS NULL OR dietary_tags ? $2)
      ORDER BY created_at,id`,
      [course, tag],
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
    return (await list(this.db, 'SELECT * FROM menu_items WHERE id=$1 AND NOT is_deleted AND is_available', [id]))[0];
  }
}

Injectable()(MenuService);
Reflect.defineMetadata('design:paramtypes', [PostgresService], MenuService);

module.exports = { MenuService };
