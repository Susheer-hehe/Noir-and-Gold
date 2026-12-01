'use strict';

/**
 * PromotionsService — Seasonal offers filtered by current date (Member 3)
 *
 * GET /api/promotions  — returns active promotions (startDate <= today <= endDate, !isArchived)
 */

const { Injectable, NotFoundException } = require('@nestjs/common');
const { v4: uuidv4 } = require('uuid');
const { InMemoryStoreService } = require('../store/in-memory-store.service');

class PromotionsService {
  constructor(store) {
    this.store = store;
  }

  /** Public: return active promotions only */
  findActive() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return this.store.promotions.filter((promo) => {
      if (promo.isArchived) return false;
      const start = new Date(promo.startDate);
      const end = new Date(promo.endDate);
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      return today >= start && today <= end;
    });
  }

  /** Admin: return all promotions including archived */
  findAll() {
    return [...this.store.promotions];
  }

  findById(id) {
    const promo = this.store.promotions.find((p) => p.id === id);
    if (!promo) throw new NotFoundException(`Promotion ${id} not found.`);
    return promo;
  }

  create(data) {
    const now = new Date().toISOString();
    const promo = {
      id: uuidv4(),
      title: data.title.trim(),
      description: (data.description || '').trim(),
      discountPercent: data.discountPercent ?? 0,
      startDate: data.startDate,
      endDate: data.endDate,
      isArchived: data.isArchived ?? false,
      createdAt: now,
      updatedAt: now,
    };
    this.store.promotions.push(promo);
    return promo;
  }

  update(id, updates) {
    const idx = this.store.promotions.findIndex((p) => p.id === id);
    if (idx === -1) throw new NotFoundException(`Promotion ${id} not found.`);
    this.store.promotions[idx] = {
      ...this.store.promotions[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    return { ...this.store.promotions[idx] };
  }

  archive(id) {
    return this.update(id, { isArchived: true });
  }

  delete(id) {
    const idx = this.store.promotions.findIndex((p) => p.id === id);
    if (idx === -1) throw new NotFoundException(`Promotion ${id} not found.`);
    this.store.promotions.splice(idx, 1);
    return { message: `Promotion ${id} deleted.` };
  }
}

Injectable()(PromotionsService);
Reflect.defineMetadata('design:paramtypes', [InMemoryStoreService], PromotionsService);

module.exports = { PromotionsService };
