'use strict';

const { randomBytes, randomUUID } = require('node:crypto');
const { BadRequestException, ConflictException, Injectable, NotFoundException } = require('@nestjs/common');
const { RESERVATION_STATUS } = require('../common/constants');
const { PostgresService } = require('../database/postgres.service');
const { TablesService, mapTable } = require('../tables/tables.service');

const restaurantClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Karachi',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const mapReservation = (r) => ({
  id: r.id,
  bookingRef: r.booking_ref,
  tableId: r.table_id,
  userId: r.user_id,
  guestName: r.guest_name,
  guestEmail: r.guest_email,
  dietaryPreference: r.dietary_preference,
  zone: r.zone,
  date:
    typeof r.reservation_date === 'string'
      ? r.reservation_date.slice(0, 10)
      : r.reservation_date.toISOString().slice(0, 10),
  time: String(r.reservation_time).slice(0, 5),
  partySize: r.party_size,
  specialRequests: r.special_requests,
  source: r.source,
  status: r.status,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const { member } = require('../database/records');
class ReservationsService {
  constructor(database, tablesService, mail) {
    this.mail = mail;
    this.database = database;
    this.tablesService = tablesService;
  }

  _assertFuture(date, time, allowCurrent) {
    const now = Object.fromEntries(restaurantClock.formatToParts().map(({ type, value }) => [type, value]));
    const current = `${now.year}-${now.month}-${now.day}T${now.hour}:${now.minute}`;
    const slot = `${date}T${time}`;
    if (slot < current || (!allowCurrent && slot === current))
      throw new BadRequestException('The reservation date and time must be in the future.');
  }

  async _checkTable(client, { tableId, date, time, partySize }, ignoredBookingRef, allowCurrent = false) {
    this._assertFuture(date, time, allowCurrent);
    const { rows } = await client.query('SELECT * FROM restaurant_tables WHERE id=$1 FOR UPDATE', [tableId]);
    if (!rows[0]) throw new NotFoundException('Table not found.');
    const table = mapTable(rows[0]);
    if (partySize > table.capacity)
      throw new BadRequestException(`This table seats up to ${table.capacity} guests.`);
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
      JSON.stringify([table.zone, date, time]),
    ]);
    const status = await this.tablesService.getTableStatus(table, date, time, ignoredBookingRef, client);
    if (status !== 'available')
      throw new ConflictException(
        status === 'reserved'
          ? 'This table is already reserved for the selected date and time.'
          : 'This table is unavailable.',
      );
    return table;
  }

  async create(details, requestUser) {
    const result = await this.database.transaction((client) => this.book(client, details, requestUser));
    await this.mail.sendReservationConfirmation?.(result);
    return result;
  }

  async book(client, details, requestUser, quote = false) {
    const user = await member(client, requestUser);
    const guestName = details.name?.trim() || user?.fullName || details.guestName?.trim();
    if (!guestName) throw new BadRequestException('Guest name required for manual bookings.');
    const { tableId, date, time, partySize, specialRequests = details.notes ?? '' } = details;
    const table = await this._checkTable(client, { tableId, date, time, partySize }, null, !user);
    if (quote) return Math.round(table.minimumSpend * 20) / 100;
    const bookingRef = `NG-${randomBytes(16).toString('hex').toUpperCase()}`;
    try {
      const { rows } = await client.query(
        `INSERT INTO reservations (id,booking_ref,table_id,user_id,guest_name,guest_email,dietary_preference,zone,reservation_date,reservation_time,party_size,special_requests,source)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::date,$10::time,$11,$12,$13) RETURNING *`,
        [
          randomUUID(),
          bookingRef,
          tableId,
          user?.id || null,
          guestName,
          user?.email || details.guestEmail?.toLowerCase(),
          user?.dietaryPreference || null,
          table.zone,
          date,
          time,
          partySize,
          specialRequests.trim(),
          user ? 'online' : details.source || 'walk-in',
        ],
      );
      return {
        ...mapReservation(rows[0]),
        table: table.number,
        message: user
          ? `Welcome back, ${user.fullName}. Your reservation is confirmed.`
          : 'Your reservation is confirmed.',
      };
    } catch (error) {
      if (error.code === '23505')
        throw new ConflictException('This table is already reserved for the selected date and time.');
      throw error;
    }
  }

  checkOwner(reservation, user) {
    if (user?.role !== 'admin' && (!user?.userId || reservation.userId !== user.userId))
      throw new NotFoundException('Reservation not found.');
  }

  async get(bookingRef, user) {
    const reservation = await this.findReservation(bookingRef);
    this.checkOwner(reservation, user);
    return reservation;
  }
  async findReservation(bookingRef) {
    const { rows } = await this.database.query('SELECT * FROM reservations WHERE booking_ref=$1', [
      bookingRef,
    ]);
    if (!rows[0]) throw new NotFoundException('Reservation not found.');
    return mapReservation(rows[0]);
  }

  async update(bookingRef, details, user) {
    if (
      !details ||
      typeof details !== 'object' ||
      Array.isArray(details) ||
      Object.keys(details).length === 0
    )
      throw new BadRequestException('Provide at least one reservation field to update in a JSON object.');
    return this.database.transaction(async (client) => {
      const { rows } = await client.query('SELECT * FROM reservations WHERE booking_ref=$1 FOR UPDATE', [
        bookingRef,
      ]);
      if (!rows[0]) throw new NotFoundException('Reservation not found.');
      const old = mapReservation(rows[0]);
      this.checkOwner(old, user);
      if (old.status !== RESERVATION_STATUS.CONFIRMED)
        throw new ConflictException('Only confirmed reservations can be modified.');
      const input = {
        tableId: details.tableId ?? old.tableId,
        date: details.date ?? old.date,
        time: details.time ?? old.time,
        partySize: details.partySize ?? old.partySize,
      };
      const table = await this._checkTable(client, input, bookingRef, user.role === 'admin');
      const { rows: updated } = await client.query(
        `UPDATE reservations SET table_id=$2,zone=$3,reservation_date=$4::date,reservation_time=$5::time,party_size=$6,special_requests=$7,updated_at=now() WHERE booking_ref=$1 RETURNING *`,
        [
          bookingRef,
          input.tableId,
          table.zone,
          input.date,
          input.time,
          input.partySize,
          (details.specialRequests ?? old.specialRequests ?? '').trim(),
        ],
      );
      return mapReservation(updated[0]);
    });
  }

  async cancel(bookingRef, user) {
    await this.get(bookingRef, user);
    const { rows } = await this.database.query(
      'UPDATE reservations SET status=$2,updated_at=now() WHERE booking_ref=$1 AND status=$3 AND ($4::boolean OR user_id=$5) RETURNING *',
      [
        bookingRef,
        RESERVATION_STATUS.CANCELLED,
        RESERVATION_STATUS.CONFIRMED,
        user.role === 'admin',
        user.userId,
      ],
    );
    if (rows[0]) {
      const result = mapReservation(rows[0]);
      this.mail.sendReservationCancellation?.(result);
      return result;
    }
    const existing = await this.get(bookingRef, user);
    if (existing.status === RESERVATION_STATUS.CANCELLED) return existing;
    throw new ConflictException('Only confirmed reservations can be cancelled.');
  }
}

Injectable()(ReservationsService);
Reflect.defineMetadata(
  'design:paramtypes',
  [PostgresService, TablesService, require('../mail/mail.service').MailService],
  ReservationsService,
);
module.exports = { ReservationsService, mapReservation };
