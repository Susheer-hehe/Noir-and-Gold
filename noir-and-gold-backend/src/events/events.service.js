'use strict';
const {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
  ForbiddenException,
} = require('@nestjs/common');
const { randomUUID } = require('node:crypto');
const { PostgresService } = require('../database/postgres.service');
const { one, list, save, member, record } = require('../database/records');
const { MailService } = require('../mail/mail.service');
const { randomBytes } = require('node:crypto');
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
  if (!user || (event.userId !== user.userId))
    throw new ForbiddenException('Access denied.');
}

class EventsService {
  constructor(db, mail, payments) {
    this.payments = payments;
    this.mail = mail;
    this.db = db;
  }

  async create(data, user) {
    const event = await this.db.transaction(async (db) => {
      const owner = await member(db, user);
      const name = owner?.fullName || data.guestName || data.contactName;
      const email = owner?.email || data.guestEmail || data.contactEmail;
      if (!name || !email) throw new BadRequestException('Contact details required.');
      return shape(
        await one(
          db,
          `INSERT INTO event_requests(id,event_ref,user_id,contact_name,contact_email,
        venue,event_type,preferred_date,preferred_time,guest_count,catering_notes)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
          [
            randomUUID(),
            'EVT-' + randomBytes(16).toString('hex').toUpperCase(),
            owner?.id,
            name.trim(),
            email.toLowerCase(),
            data.venue,
            data.eventType || 'Private Dining',
            data.date,
            data.time,
            data.guestCount,
            data.specialRequests ?? data.notes ?? '',
          ],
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
        this.db,
        `SELECT * FROM event_requests WHERE NOT is_deleted AND ($1 OR user_id=$2)
      AND ($3::text IS NULL OR status=$3) AND ($4::text IS NULL OR venue=$4) ORDER BY created_at`,
        [management && user.role === 'admin', user.userId, status, venue],
      )
    ).map(shape);
  }
  async findOne(id, user) {
    const event = shape(
      await one(this.db, 'SELECT * FROM event_requests WHERE id=$1 AND NOT is_deleted', [id]),
    );
    if (user?.role !== 'admin') authorize(event, user);
    return event;
  }
  async findByRef(ref) {
    return shape(
      await one(this.db, 'SELECT * FROM event_requests WHERE event_ref=$1 AND NOT is_deleted', [ref]),
    );
  }
  updateStatus(id, status) {
    if (!['approved', 'confirmed', 'declined'].includes(status))
      throw new BadRequestException('Invalid event status.');
    return this.update(id, { status }, { role: 'admin' }, false, true);
  }
  async update(id, changes, user, cancel = false, management = false) {
    const { event, changed } = await this.db.transaction(async (db) => {
      const old = shape(
        await one(db, 'SELECT * FROM event_requests WHERE id=$1 AND NOT is_deleted FOR UPDATE', [id]),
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
      const status = changes.status === 'confirmed' && old.status !== 'confirmed'
        ? 'approved' : changes.status ?? old.status;
      if (['approved', 'confirmed'].includes(status)) {
        if (!time) throw new BadRequestException('Set a time before approving the event.');
        await db.query('SELECT pg_advisory_xact_lock(hashtext($1))', [JSON.stringify([venue, date, time])]);
        const conflicts = await db.query(
          `SELECT 1 FROM reservations WHERE zone=$1 AND reservation_date=$2 AND reservation_time=$3 AND status IN ('confirmed','seated')
          UNION ALL SELECT 1 FROM event_requests WHERE venue=$1 AND preferred_date=$2 AND preferred_time=$3
          AND id<>$4 AND status IN ('approved','confirmed') AND NOT is_deleted`,
          [venue, date, time, id],
        );
        if (conflicts.rows.length) throw new ConflictException('Venue already booked.');
      }
      const changed = old.status !== status;
      if (
        changed &&
        old.status !== 'pending' &&
        !(['approved', 'confirmed'].includes(old.status) && ['withdrawn', 'declined'].includes(status))
      )
        throw new BadRequestException('Invalid event transition.');
      if (['approved', 'confirmed'].includes(old.status) && (guestCount !== old.guestCount || venue !== old.venue))
        throw new BadRequestException('Deposit terms are locked.');
      if (changed && old.paymentStatus === 'paid') await this.payments.refund(db, id);
      const event = shape(
        await one(
          db,
          `UPDATE event_requests SET venue=$2,preferred_date=$3,preferred_time=$4,status=$5,
        guest_count=$6,event_type=$7,catering_notes=$8,updated_at=now() WHERE id=$1 RETURNING *`,
          [id, venue, date, time, status, guestCount, eventType, specialRequests],
        ),
      );
      return { event, changed };
    });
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
  [PostgresService, MailService, require('../payments/payments.service').PaymentsService],
  EventsService,
);
module.exports = { EventsService };
