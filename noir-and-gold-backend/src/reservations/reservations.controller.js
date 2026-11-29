'use strict';

const { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } = require('@nestjs/common');
const { CurrentUser } = require('../common/decorators/current-user.decorator');
const { OptionalJwtAuthGuard } = require('../common/guards/optional-jwt-auth.guard');
const { CreateReservationDto, UpdateReservationDto } = require('./dto/reservation.dto');
const { ReservationsService } = require('./reservations.service');

class ReservationsController {
  constructor(reservationsService) {
    this.reservationsService = reservationsService;
  }

  create(details, user) {
    return this.reservationsService.create(details, user);
  }

  get(bookingRef) {
    return this.reservationsService.get(bookingRef);
  }

  update(bookingRef, details) {
    return this.reservationsService.update(bookingRef, details);
  }

  cancel(bookingRef) {
    return this.reservationsService.cancel(bookingRef);
  }
}

Controller('reservations')(ReservationsController);
Reflect.defineMetadata('design:paramtypes', [ReservationsService], ReservationsController);

const prototype = ReservationsController.prototype;
const createDescriptor = Object.getOwnPropertyDescriptor(prototype, 'create');
Post()(prototype, 'create', createDescriptor);
UseGuards(OptionalJwtAuthGuard)(prototype, 'create', createDescriptor);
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
