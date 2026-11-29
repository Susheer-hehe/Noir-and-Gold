'use strict';

const { randomUUID } = require('node:crypto');
const { BadRequestException, ConflictException, Injectable, NotFoundException } = require('@nestjs/common');
const { ROLES } = require('../common/constants');
const { InMemoryStoreService } = require('../store/in-memory-store.service');

class OrdersService {
  constructor(store) {
    this.store = store;
  }

  create(details, requestUser) {
    const user = requestUser && this.store.findUserById(requestUser.userId);
    if (!user && (!details.guestName || !details.guestEmail)) {
      throw new BadRequestException('Guests must provide guestName and guestEmail.');
    }

    const isMember = user?.role === ROLES.MEMBER;
    let originalTotalCents = 0;
    let savedCents = 0;
    const items = details.items.map(({ menuItemId, quantity }) => {
      const menuItem = this.store.findMenuItemById(menuItemId);
      if (!menuItem) throw new NotFoundException(`Menu item ${menuItemId} not found.`);
      if (!menuItem.isAvailable) throw new ConflictException(`${menuItem.name} is unavailable.`);

      const unitPriceCents = Math.round(menuItem.price * 100);
      if (!Number.isFinite(menuItem.price) || menuItem.price < 0 || !Number.isSafeInteger(unitPriceCents)) {
        throw new ConflictException(`${menuItem.name} has an invalid price.`);
      }

      const memberDiscount = menuItem.memberDiscountPercent;
      const discountPercent = isMember && Number.isFinite(memberDiscount) && memberDiscount > 0 && memberDiscount <= 100
        ? memberDiscount
        : 0;
      const subtotalCents = unitPriceCents * quantity;
      if (!Number.isSafeInteger(quantity) || !Number.isSafeInteger(originalTotalCents + subtotalCents)) {
        throw new BadRequestException('Order quantity or total is too large.');
      }

      // Round per unit so splitting the same item across lines gives the same total.
      const lineSavingsCents = Math.round(unitPriceCents * discountPercent / 100) * quantity;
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

    this.store.orders.push(order);
    let message = 'Your order is confirmed.';
    if (isMember) {
      message = savedCents > 0
        ? `Member privilege applied for ${user.fullName}. You saved $${order.memberDiscountSaved.toFixed(2)}.`
        : `Welcome back, ${user.fullName}. Your order is confirmed.`;
    }
    return { ...order, message };
  }
}

Injectable()(OrdersService);
Reflect.defineMetadata('design:paramtypes', [InMemoryStoreService], OrdersService);

module.exports = { OrdersService };
