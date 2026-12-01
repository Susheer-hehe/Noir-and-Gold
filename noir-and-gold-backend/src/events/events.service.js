'use strict';

/**
 * EventsService — Private event bookings for Chef's VIP Vault and Skyline Terrace (Member 3)
 *
 * POST /api/events         — create event request (guest or member)
 * GET  /api/events         — list events (members see their own; admin sees all)
 * GET  /api/events/:id     — get one event
 * PATCH /api/events/:id    — update event
 * DELETE /api/events/:id   — cancel/withdraw event
 */

const { randomBytes } = require('node:crypto');
const {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} = require('@nestjs/common');
const { isISO8601 } = require('class-validator');
const { v4: uuidv4 } = require('uuid');
const { EVENT_STATUS, PRIVATE_EVENT_VENUES, RESERVATION_STATUS, ROLES } = require('../common/constants');
const { InMemoryStoreService } = require('../store/in-memory-store.service');
const { MailService } = require('../mail/mail.service');

class EventsService {
  constructor(store, mailService) {
    this.store = store;
    this.mailService = mailService;
  }

  _generateEventRef() {
    let ref;
    do {
      ref = `EVT-${randomBytes(3).toString('hex').toUpperCase()}`;
    } while (this.store.eventRequests.some((e) => e.eventRef === ref));
    return ref;
  }

  create(data, requestUser) {
    const user = requestUser && this.store.findUserById(requestUser.userId);

    // Guests must supply contact details
    if (!user && (!data.guestName || !data.guestEmail)) {
      throw new BadRequestException('Guests must supply guestName and guestEmail.');
    }

    const now = new Date().toISOString();
    const event = {
      id: uuidv4(),
      eventRef: this._generateEventRef(),
      userId: user?.id ?? null,
      contactName: user ? user.fullName : (data.guestName || data.contactName).trim(),
      contactEmail: user ? user.email : (data.guestEmail || data.contactEmail).toLowerCase(),
      venue: data.venue,
      date: data.date,
      time: data.time,
      guestCount: data.guestCount,
      eventType: (data.eventType || 'Private Dining').trim(),
      specialRequests: (data.specialRequests || '').trim(),
      status: EVENT_STATUS.PENDING,
      depositPaid: false,
      depositAmount: this._calcDeposit(data.venue, data.guestCount),
      createdAt: now,
      updatedAt: now,
    };

    this.store.eventRequests.push(event);

    // Fire confirmation email (logs to terminal)
    this.mailService.sendEventConfirmation(event);

    const greeting = user
      ? `Welcome back, ${user.fullName}. Your private event request has been received.`
      : 'Your private event request has been received. We will contact you shortly.';

    return { ...event, message: greeting };
  }

  /**
   * Calculate a deposit based on venue and headcount.
   * VIP Vault: $150 per person; Skyline Terrace: $120 per person. Min $500.
   */
  _calcDeposit(venue, guestCount) {
    const ratePerPerson = venue.includes('VIP') ? 150 : 120;
    return Math.max(500, ratePerPerson * guestCount);
  }

  findAll(requestUser) {
    if (!requestUser) return [];

    if (requestUser.role === ROLES.ADMIN) {
      return [...this.store.eventRequests];
    }

    // Members see only their own events
    return this.store.eventRequests.filter((e) => e.userId === requestUser.userId);
  }

  _findEvent(id) {
    const event = this.store.eventRequests.find((e) => e.id === id);
    if (!event) throw new NotFoundException(`Event ${id} not found.`);
    return event;
  }

  findOne(id, requestUser) {
    const event = this._findEvent(id);
    // Guests cannot look up events by id unless admin; members see their own
    if (requestUser) {
      if (requestUser.role !== ROLES.ADMIN && event.userId !== requestUser.userId) {
        throw new ForbiddenException('Access denied.');
      }
    } else {
      throw new ForbiddenException('Authentication required to view event details.');
    }

    return event;
  }

  findByRef(eventRef) {
    const event = this.store.eventRequests.find((e) => e.eventRef === eventRef);
    if (!event) throw new NotFoundException(`Event ${eventRef} not found.`);
    return event;
  }

  update(id, updates, requestUser) {
    const event = this.findOne(id, requestUser);
    const isAdmin = requestUser.role === ROLES.ADMIN;
    if (!isAdmin && updates.status !== undefined) {
      throw new ForbiddenException('Only an administrator can change an event status.');
    }
    if (!isAdmin && event.status !== EVENT_STATUS.PENDING) {
      throw new BadRequestException(`Cannot modify an event with status '${event.status}'.`);
    }
    return this._saveUpdate(event, updates);
  }

  updateStatus(id, status) {
    const event = this._findEvent(id);
    if (!Object.values(EVENT_STATUS).includes(status)) {
      throw new BadRequestException('Invalid event status.');
    }
    return this._saveUpdate(event, { status });
  }

  _saveUpdate(event, updates) {
    const updated = {
      ...event,
      ...updates,
      id: event.id,
      eventRef: event.eventRef,
      updatedAt: new Date().toISOString(),
    };
    if (updated.status === EVENT_STATUS.CONFIRMED) this._checkAvailability(updated);
    Object.assign(event, updated);
    return { ...event };
  }

  _checkAvailability({ id, venue, date, time }) {
    if (!PRIVATE_EVENT_VENUES.includes(venue) ||
        typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !isISO8601(date, { strict: true }) ||
        typeof time !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      throw new BadRequestException('A confirmed event needs a valid venue, date (YYYY-MM-DD), and time (HH:mm).');
    }
    const hasReservation = this.store.reservations.some((reservation) =>
      reservation.zone === venue && reservation.date === date && reservation.time === time &&
      reservation.status !== RESERVATION_STATUS.CANCELLED,
    );
    if (hasReservation || this.store.hasConfirmedEventAt(venue, date, time, id)) {
      throw new ConflictException('The venue already has a booking at the selected date and time.');
    }
  }

  cancel(id, requestUser) {
    const idx = this.store.eventRequests.findIndex((e) => e.id === id);
    if (idx === -1) throw new NotFoundException(`Event ${id} not found.`);

    const event = this.store.eventRequests[idx];

    if (requestUser?.role !== ROLES.ADMIN && event.userId !== requestUser?.userId) {
      throw new ForbiddenException('Access denied.');
    }

    const newStatus =
      requestUser?.role === ROLES.ADMIN ? EVENT_STATUS.DECLINED : EVENT_STATUS.WITHDRAWN;

    this.store.eventRequests[idx] = {
      ...event,
      status: newStatus,
      updatedAt: new Date().toISOString(),
    };

    if (event.contactEmail) this.mailService.sendEventCancellation({ ...this.store.eventRequests[idx] });

    return { message: `Event ${event.eventRef} has been ${newStatus}.` };
  }
}

Injectable()(EventsService);
Reflect.defineMetadata(
  'design:paramtypes',
  [InMemoryStoreService, MailService],
  EventsService,
);

module.exports = { EventsService };
