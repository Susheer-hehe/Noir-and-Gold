'use strict';

const { randomUUID } = require('node:crypto');
const { BadRequestException, ConflictException, Injectable, NotFoundException } = require('@nestjs/common');
const { ROLES } = require('../common/constants');
const { calculateUnitPricing } = require('../common/pricing');
const { PostgresService } = require('../database/postgres.service');

const { member, list } = require('../database/records');
class OrdersService {
  constructor(db) {
    this.db = db;
  }

  create(details, requestUser) {
    return this.db.transaction((db) => this.placeOrder(db, details, requestUser));
  }

  async placeOrder(db, details, requestUser, quote = false) {
    const user = await member(db, requestUser);
    if (!user && (!details.guestName || !details.guestEmail)) {
      throw new BadRequestException('Guests must provide guestName and guestEmail.');
    }

    const isMember = user?.role === ROLES.MEMBER;
    let originalTotalCents = 0;
    let savedCents = 0;
    const dishes = await list(
      db,
      'SELECT * FROM menu_items WHERE id=ANY($1::text[]) AND NOT is_deleted FOR SHARE',
      [details.items.map((item) => item.menuItemId)],
    );
    const items = details.items.map(({ menuItemId, quantity }) => {
      const menuItem = dishes.find((dish) => dish.id === menuItemId);
      if (!menuItem) throw new NotFoundException(`Menu item ${menuItemId} not found.`);
      if (!menuItem.isAvailable) throw new ConflictException(`${menuItem.name} is unavailable.`);

      const { unitPriceCents, discountPercent, unitSavingsCents } = calculateUnitPricing(
        menuItem.price,
        isMember ? menuItem.memberDiscountPercent : 0,
      );
      if (!Number.isFinite(menuItem.price) || menuItem.price < 0 || !Number.isSafeInteger(unitPriceCents)) {
        throw new ConflictException(`${menuItem.name} has an invalid price.`);
      }

      const subtotalCents = unitPriceCents * quantity;
      if (!Number.isSafeInteger(quantity) || !Number.isSafeInteger(originalTotalCents + subtotalCents)) {
        throw new BadRequestException('Order quantity or total is too large.');
      }

      // Round per unit so splitting the same item across lines gives the same total.
      const lineSavingsCents = unitSavingsCents * quantity;
      originalTotalCents += subtotalCents;
      savedCents += lineSavingsCents;

      return {
        menuItemId,
        name: menuItem.name,
        quantity,
        unitPrice: unitPriceCents / 100,
        discountPercent,
        originalTotal: subtotalCents / 100,
        memberDiscountSaved: lineSavingsCents / 100,
        finalTotal: (subtotalCents - lineSavingsCents) / 100,
      };
    });

    const now = new Date().toISOString();
    const order = {
      id: randomUUID(),
      userId: user?.id ?? null,
      guestName: user ? user.fullName : details.guestName.trim(),
      guestEmail: user ? user.email : details.guestEmail.toLowerCase(),
      dietaryPreference: user?.dietaryPreference ?? null,
      items,
      originalTotal: originalTotalCents / 100,
      discountApplied: savedCents / 100,
      memberDiscountSaved: savedCents / 100,
      finalTotal: (originalTotalCents - savedCents) / 100,
      status: 'confirmed',
      createdAt: now,
      updatedAt: now,
    };

    if (originalTotalCents > 999999999999) throw new BadRequestException('Order total is too large.');
    if (quote) return order.finalTotal;
    await db.query(
      `INSERT INTO orders(id,user_id,guest_name,guest_email,dietary_preference,original_total,discount_applied,final_total,created_at,updated_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9)`,
      [
        order.id,
        order.userId,
        order.guestName,
        order.guestEmail,
        order.dietaryPreference,
        order.originalTotal,
        order.discountApplied,
        order.finalTotal,
        now,
      ],
    );
    for (const line of items) {
      await db.query(
        `INSERT INTO order_items(order_id,menu_item_id,item_name,quantity,unit_price,discount_percent,original_total,discount_saved,final_total)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          order.id,
          line.menuItemId,
          line.name,
          line.quantity,
          line.unitPrice,
          line.discountPercent,
          line.originalTotal,
          line.memberDiscountSaved,
          line.finalTotal,
        ],
      );
    }
    let message = 'Your order is confirmed.';
    if (isMember) {
      message =
        savedCents > 0
          ? `Member privilege applied for ${user.fullName}. You saved $${order.memberDiscountSaved.toFixed(2)}.`
          : `Welcome back, ${user.fullName}. Your order is confirmed.`;
    }
    return { ...order, message };
  }
}

Injectable()(OrdersService);
Reflect.defineMetadata('design:paramtypes', [PostgresService], OrdersService);

module.exports = { OrdersService };
