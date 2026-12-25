'use strict';

const { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } = require('@nestjs/common');
const { beginCheckout } = require('../payments/checkout');
const { CurrentUser } = require('../common/decorators/current-user.decorator');
const { JwtAuthGuard } = require('../common/guards/jwt-auth.guard');
const { CreateReservationDto, UpdateReservationDto } = require('./dto/reservation.dto');
const { ReservationsService } = require('./reservations.service');

class ReservationsController {
  constructor(reservationsService) {
    this.reservationsService = reservationsService;
  }

  create(details, user) {
    const service = this.reservationsService;
    if (process.env.NODE_ENV === 'test' && !process.env.STRIPE_SECRET_KEY) return service.create(details, user);
    return beginCheckout(service.database, 'reservations', details, user,
      client => service.book(client, details, user, true));
  }

  get(bookingRef, user) {
    return this.reservationsService.get(bookingRef, user);
  }

  update(bookingRef, details, user) {
    return this.reservationsService.update(bookingRef, details, user);
  }

  cancel(bookingRef, user) {
    return this.reservationsService.cancel(bookingRef, user);
  }
}

Controller('reservations')(ReservationsController);
Reflect.defineMetadata('design:paramtypes', [ReservationsService], ReservationsController);

const prototype = ReservationsController.prototype;
const createDescriptor = Object.getOwnPropertyDescriptor(prototype, 'create');
Post()(prototype, 'create', createDescriptor);
UseGuards(JwtAuthGuard)(ReservationsController);
for (const [method, index] of [
  ['get', 1],
  ['update', 2],
  ['cancel', 1],
]) {
  CurrentUser()(prototype, method, index);
}
Body()(prototype, 'create', 0);
CurrentUser()(prototype, 'create', 1);
Reflect.defineMetadata('design:paramtypes', [CreateReservationDto, Object], prototype, 'create');

Get(':bookingRef')(prototype, 'get', Object.getOwnPropertyDescriptor(prototype, 'get'));
Param('bookingRef')(prototype, 'get', 0);

Patch(':bookingRef')(prototype, 'update', Object.getOwnPropertyDescriptor(prototype, 'update'));
Param('bookingRef')(prototype, 'update', 0);
Body()(prototype, 'update', 1);
Reflect.defineMetadata('design:paramtypes', [String, UpdateReservationDto], prototype, 'update');

Delete(':bookingRef')(prototype, 'cancel', Object.getOwnPropertyDescriptor(prototype, 'cancel'));
Param('bookingRef')(prototype, 'cancel', 0);

module.exports = { ReservationsController };
