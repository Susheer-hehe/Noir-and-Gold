'use strict';
const {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
  ForbiddenException,
} = require('@nestjs/common');
const { randomUUID } = require('node:crypto');
const { PrismaService } = require('../database/prisma.service');
const { one, list, asTime, member } = require('../database/records');
const { MailService } = require('../mail/mail.service');
const { randomBytes } = require('node:crypto');
const { restaurantNow } = require('../common/restaurant-clock');

function assertUpcomingEvent(date, time) {
  const now = restaurantNow();
  if (date < now.slice(0, 10) || (time && `${date}T${time}` <= now)) {
    throw new BadRequestException('The event date and time must be in the future.');
  }
}

function shape({ preferredDate, preferredTime, cateringNotes, paymentStatus, ...row }) {
  return {
    ...row,
    eventId: row.id,
    notes: cateringNotes,
    date: preferredDate,
    time: preferredTime?.slice(0, 5),
    specialRequests: cateringNotes,
    paymentStatus,
    depositPaid: paymentStatus === 'paid',
  };
}
function authorize(event, user) {
  if (!user || event.userId !== user.userId) throw new ForbiddenException('Access denied.');
}

class EventsService {
  constructor(db, mail, payments) {
    this.payments = payments;
    this.mail = mail;
    this.db = db;
  }

  async create(data, user) {
    assertUpcomingEvent(data.date, data.time);
    const event = await this.db.$transaction(async (db) => {
      const owner = await member(db, user);
      const name = owner?.fullName || data.guestName || data.contactName;
      const email = owner?.email || data.guestEmail || data.contactEmail;
      if (!name || !email) throw new BadRequestException('Contact details required.');
      return shape(
        await one(
          db.event_requests.create({
            data: {
              id: randomUUID(),
              event_ref: 'EVT-' + randomBytes(16).toString('hex').toUpperCase(),
              user_id: owner?.id,
              contact_name: name.trim(),
              contact_email: email.toLowerCase(),
              venue: data.venue,
              event_type: data.eventType || 'Private Dining',
              preferred_date: new Date(data.date),
              preferred_time: asTime(data.time),
              guest_count: data.guestCount,
              catering_notes: data.specialRequests ?? data.notes ?? '',
            },
          }),
        ),
      );
    });
    this.mail.sendEventConfirmation(event);
    return {
      ...event,
      message:
        (user ? 'Welcome back, ' + event.contactName + '. ' : '') +
        'Your private event request has been received.',
    };
  }
  async findAll(user, { status, venue } = {}, management = false) {
    if (!user) return [];
    return (
      await list(
        this.db.event_requests.findMany({
          where: {
            is_deleted: false,
            user_id: management && user.role === 'admin' ? undefined : user.userId,
            status,
            venue,
          },
          orderBy: { created_at: 'asc' },
        }),
      )
    ).map(shape);
  }
  async findOne(id, user) {
    const event = shape(await one(this.db.event_requests.findUnique({ where: { id, is_deleted: false } })));
    if (user?.role !== 'admin') authorize(event, user);
    return event;
  }
  async findByRef(ref) {
    return shape(
      await one(this.db.event_requests.findUnique({ where: { event_ref: ref, is_deleted: false } })),
    );
  }
  updateStatus(id, status) {
    if (!['approved', 'confirmed', 'declined'].includes(status))
      throw new BadRequestException('Invalid event status.');
    return this.update(id, { status }, { role: 'admin' }, false, true);
  }
  async update(id, changes, user, cancel = false, management = false) {
    const { event, changed } = await this.db.$transaction(async (db) => {
      const old = shape(
        await one(
          db.$queryRaw`SELECT * FROM event_requests WHERE id=${id}::uuid AND NOT is_deleted FOR UPDATE`.then(
            (rows) => rows[0],
          ),
        ),
      );
      if (management) {
        if (user.role !== 'admin') throw new ForbiddenException();
        if (old.status !== 'pending') throw new ConflictException('This request was already reviewed.');
      } else authorize(old, user);
      if (!cancel && !management) {
        if (changes.status !== undefined) throw new ForbiddenException('Only admins can change status.');
        if (old.status !== 'pending') throw new BadRequestException('Only pending events can be edited.');
      }
      const { venue, date, time, guestCount, eventType, specialRequests } = { ...old, ...changes };
      // Older admin clients use "confirmed" to request approval.
      const status =
        changes.status === 'confirmed' && old.status !== 'confirmed'
          ? 'approved'
          : (changes.status ?? old.status);
      if (!cancel && (!management || status === 'approved' || status === 'confirmed')) {
        assertUpcomingEvent(date, time);
      }
      if (['approved', 'confirmed'].includes(status)) {
        if (!time) throw new BadRequestException('Set a time before approving the event.');
        await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${JSON.stringify([venue, date, time])}))`;
        if (
          (await db.reservations.findFirst({
            where: {
              zone: venue,
              reservation_date: new Date(date),
              reservation_time: asTime(time),
              status: { in: ['confirmed', 'seated'] },
            },
          })) ||
          (await db.event_requests.findFirst({
            where: {
              venue,
              preferred_date: new Date(date),
              preferred_time: asTime(time),
              id: { not: id },
              status: { in: ['approved', 'confirmed'] },
              is_deleted: false,
            },
          }))
        )
          throw new ConflictException('Venue already booked.');
      }
      const changed = old.status !== status;
      if (
        changed &&
        old.status !== 'pending' &&
        !(['approved', 'confirmed'].includes(old.status) && ['withdrawn', 'declined'].includes(status))
      )
        throw new BadRequestException('Invalid event transition.');
      if (
        ['approved', 'confirmed'].includes(old.status) &&
        (guestCount !== old.guestCount || venue !== old.venue)
      )
        throw new BadRequestException('Deposit terms are locked.');
      if (changed && old.paymentStatus === 'paid') await this.payments.refund(db, id);
      const event = shape(
        await one(
          db.event_requests.update({
            where: { id },
            data: {
              venue,
              preferred_date: new Date(date),
              preferred_time: asTime(time),
              status,
              guest_count: guestCount,
              event_type: eventType,
              catering_notes: specialRequests,
              updated_at: new Date(),
            },
          }),
        ),
      );
      return { event, changed };
    });
    if (management && changed) {
      return { ...event, emailStatus: await this.mail.sendEventStatus(event) };
    }
    if (changed && event.contactEmail) {
      if (cancel) this.mail.sendEventCancellation(event);
      else this.mail.sendEventStatus?.(event);
    }
    return event;
  }
  async cancel(id, user) {
    const status = 'withdrawn';
    const event = await this.update(id, { status }, user, true);

    return { message: `Event ${event.eventRef} has been ${status}.` };
  }
}
Injectable()(EventsService);
Reflect.defineMetadata(
  'design:paramtypes',
  [PrismaService, MailService, require('../payments/payments.service').PaymentsService],
  EventsService,
);
module.exports = { EventsService };
