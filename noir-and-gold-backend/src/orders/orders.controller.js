'use strict';

const { Body, Controller, Post, UseGuards } = require('@nestjs/common');
const { beginCheckout } = require('../payments/checkout');
const { CurrentUser } = require('../common/decorators/current-user.decorator');
const { OptionalJwtAuthGuard } = require('../common/guards/optional-jwt-auth.guard');
const { CreateOrderDto } = require('./dto/create-order.dto');
const { OrdersService } = require('./orders.service');

class OrdersController {
  constructor(ordersService) {
    this.ordersService = ordersService;
  }

  create(details, user) {
    const service = this.ordersService;
    if (process.env.NODE_ENV === 'test' && !process.env.STRIPE_SECRET_KEY) return service.create(details, user);
    return beginCheckout(service.db, 'orders', details, user,
      client => service.placeOrder(client, details, user, true));
  }
}

Controller('orders')(OrdersController);
Reflect.defineMetadata('design:paramtypes', [OrdersService], OrdersController);

const prototype = OrdersController.prototype;
const descriptor = Object.getOwnPropertyDescriptor(prototype, 'create');
Post()(prototype, 'create', descriptor);
UseGuards(OptionalJwtAuthGuard)(prototype, 'create', descriptor);
Body()(prototype, 'create', 0);
CurrentUser()(prototype, 'create', 1);
Reflect.defineMetadata('design:paramtypes', [CreateOrderDto, Object], prototype, 'create');

module.exports = { OrdersController };
