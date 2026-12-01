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
const { InMemoryStoreService } = require('../store/in-memory-store.service');

class MenuService {
  constructor(store) {
    this.store = store;
  }

  /**
   * Return filtered menu items.
   * @param {string} [course]  - starter | main | dessert | beverage
   * @param {string} [tag]     - vegetarian | vegan | gluten-free | halal
   */
  findAll({ course, tag } = {}) {
    let items = this.store.menuItems.filter((item) => !item.isDeleted);

    if (course) {
      items = items.filter((item) => item.course === course);
    }

    if (tag) {
      items = items.filter((item) => Array.isArray(item.dietaryTags) && item.dietaryTags.includes(tag));
    }

    // Shape the response — clearly expose memberDiscountPercent so callers
    // can see member perks at a glance.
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
  findOne(id) {
    return this.store.findMenuItemById(id);
  }
}

Injectable()(MenuService);
Reflect.defineMetadata('design:paramtypes', [InMemoryStoreService], MenuService);

module.exports = { MenuService };
