'use strict';

/**
 * EventsController — Private event bookings (Member 3)
 *
 * POST   /api/events        — create event (guest or member via OptionalJwtAuthGuard)
 * GET    /api/events        — list events (JwtAuthGuard required)
 * GET    /api/events/:id    — get one event (JwtAuthGuard required)
 * PATCH  /api/events/:id    — update event (JwtAuthGuard required)
 * DELETE /api/events/:id    — cancel event (JwtAuthGuard required)
 */

const {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
} = require('@nestjs/common');

const { OptionalJwtAuthGuard } = require('../common/guards/optional-jwt-auth.guard');
const { JwtAuthGuard } = require('../common/guards/jwt-auth.guard');
const { CurrentUser } = require('../common/decorators/current-user.decorator');
const { EventsService } = require('./events.service');
const { CreateEventDto } = require('./dto/create-event.dto');
const { UpdateEventDto } = require('./dto/update-event.dto');

class EventsController {
  constructor(eventsService) {
    this.eventsService = eventsService;
  }

  create(body, user) {
    return this.eventsService.create(body, user);
  }

  findAll(user) {
    return this.eventsService.findAll(user);
  }

  findOne(id, user) {
    return this.eventsService.findOne(id, user);
  }

  update(id, body, user) {
    return this.eventsService.update(id, body, user);
  }

  cancel(id, user) {
    return this.eventsService.cancel(id, user);
  }
}

Controller('events')(EventsController);
Reflect.defineMetadata('design:paramtypes', [EventsService], EventsController);

// POST /api/events
UseGuards(OptionalJwtAuthGuard)(EventsController.prototype, 'create', Object.getOwnPropertyDescriptor(EventsController.prototype, 'create'));
Post()(EventsController.prototype, 'create', Object.getOwnPropertyDescriptor(EventsController.prototype, 'create'));
Body()(EventsController.prototype, 'create', 0);
CurrentUser()(EventsController.prototype, 'create', 1);

// GET /api/events
UseGuards(JwtAuthGuard)(EventsController.prototype, 'findAll', Object.getOwnPropertyDescriptor(EventsController.prototype, 'findAll'));
Get()(EventsController.prototype, 'findAll', Object.getOwnPropertyDescriptor(EventsController.prototype, 'findAll'));
CurrentUser()(EventsController.prototype, 'findAll', 0);

// GET /api/events/:id
UseGuards(JwtAuthGuard)(EventsController.prototype, 'findOne', Object.getOwnPropertyDescriptor(EventsController.prototype, 'findOne'));
Get(':id')(EventsController.prototype, 'findOne', Object.getOwnPropertyDescriptor(EventsController.prototype, 'findOne'));
Param('id')(EventsController.prototype, 'findOne', 0);
CurrentUser()(EventsController.prototype, 'findOne', 1);

// PATCH /api/events/:id
UseGuards(JwtAuthGuard)(EventsController.prototype, 'update', Object.getOwnPropertyDescriptor(EventsController.prototype, 'update'));
Patch(':id')(EventsController.prototype, 'update', Object.getOwnPropertyDescriptor(EventsController.prototype, 'update'));
Param('id')(EventsController.prototype, 'update', 0);
Body()(EventsController.prototype, 'update', 1);
CurrentUser()(EventsController.prototype, 'update', 2);
Reflect.defineMetadata('design:paramtypes', [String, UpdateEventDto, Object], EventsController.prototype, 'update');

// DELETE /api/events/:id
UseGuards(JwtAuthGuard)(EventsController.prototype, 'cancel', Object.getOwnPropertyDescriptor(EventsController.prototype, 'cancel'));
Delete(':id')(EventsController.prototype, 'cancel', Object.getOwnPropertyDescriptor(EventsController.prototype, 'cancel'));
Param('id')(EventsController.prototype, 'cancel', 0);
CurrentUser()(EventsController.prototype, 'cancel', 1);

module.exports = { EventsController };
