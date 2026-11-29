'use strict';

const { randomBytes, randomUUID } = require('node:crypto');
const { BadRequestException, ConflictException, Injectable, NotFoundException } = require('@nestjs/common');
const { RESERVATION_STATUS } = require('../common/constants');
const { InMemoryStoreService } = require('../store/in-memory-store.service');
const { TablesService } = require('../tables/tables.service');

const restaurantClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Karachi',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

class ReservationsService {
  constructor(store, tablesService) {
    this.store = store;
    this.tablesService = tablesService;
  }

  create(details, requestUser) {
    const user = requestUser && this.store.findUserById(requestUser.userId);
    if (!user && (!details.guestName || !details.guestEmail)) {
      throw new BadRequestException('Guests must provide guestName and guestEmail.');
    }

    const { tableId, date, time, partySize, specialRequests = '' } = details;
    const table = this.checkTable({ tableId, date, time, partySize });

    // The reference grants access to the booking, so use cryptographic randomness.
    let bookingRef;
    do {
      bookingRef = `NG-${randomBytes(16).toString('hex').toUpperCase()}`;
    } while (this.store.reservations.some((reservation) => reservation.bookingRef === bookingRef));

    const now = new Date().toISOString();
    const reservation = {
      id: randomUUID(),
      bookingRef,
      tableId,
      zone: table.zone,
      date,
      time,
      partySize,
      specialRequests: specialRequests.trim(),
      userId: user?.id ?? null,
      guestName: user ? user.fullName : details.guestName.trim(),
      guestEmail: user ? user.email : details.guestEmail.toLowerCase(),
      dietaryPreference: user?.dietaryPreference ?? null,
      status: RESERVATION_STATUS.CONFIRMED,
      createdAt: now,
      updatedAt: now,
    };

    this.store.reservations.push(reservation);
    const message = user
      ? `Welcome back, ${user.fullName}. Your reservation is confirmed.`
      : 'Your reservation is confirmed.';
    return { ...reservation, message };
  }

  get(bookingRef) {
    return { ...this.findReservation(bookingRef) };
  }

  update(bookingRef, details) {
    if (!details || typeof details !== 'object' || Array.isArray(details) || Object.keys(details).length === 0) {
      throw new BadRequestException('Provide at least one reservation field to update in a JSON object.');
    }

    const reservation = this.findReservation(bookingRef);
    if (reservation.status !== RESERVATION_STATUS.CONFIRMED) {
      throw new ConflictException('Only confirmed reservations can be modified.');
    }

    const {
      tableId = reservation.tableId,
      date = reservation.date,
      time = reservation.time,
      partySize = reservation.partySize,
      specialRequests = reservation.specialRequests ?? '',
    } = details;
    const table = this.checkTable({ tableId, date, time, partySize }, bookingRef);

    Object.assign(reservation, {
      tableId,
      zone: table.zone,
      date,
      time,
      partySize,
      specialRequests: specialRequests.trim(),
      updatedAt: new Date().toISOString(),
    });
    return { ...reservation };
  }

  cancel(bookingRef) {
    const reservation = this.findReservation(bookingRef);
    if (reservation.status === RESERVATION_STATUS.CANCELLED) return { ...reservation };
    if (reservation.status !== RESERVATION_STATUS.CONFIRMED) {
      throw new ConflictException('Only confirmed reservations can be cancelled.');
    }

    reservation.status = RESERVATION_STATUS.CANCELLED;
    reservation.updatedAt = new Date().toISOString();
    return { ...reservation };
  }

  findReservation(bookingRef) {
    const reservation = this.store.reservations.find((entry) => entry.bookingRef === bookingRef);
    if (!reservation) throw new NotFoundException('Reservation not found.');
    return reservation;
  }

  checkTable({ tableId, date, time, partySize }, ignoredBookingRef) {
    const now = Object.fromEntries(restaurantClock.formatToParts().map(({ type, value }) => [type, value]));
    if (`${date}T${time}` <= `${now.year}-${now.month}-${now.day}T${now.hour}:${now.minute}`) {
      throw new BadRequestException('The reservation date and time must be in the future.');
    }

    const table = this.store.tables.find((entry) => entry.id === tableId);
    if (!table) throw new NotFoundException('Table not found.');
    if (partySize > table.capacity) {
      throw new BadRequestException(`This table seats up to ${table.capacity} guests.`);
    }

    const status = this.tablesService.getTableStatus(table, date, time, ignoredBookingRef);
    if (status !== 'available') {
      throw new ConflictException(status === 'reserved'
        ? 'This table is already reserved for the selected date and time.'
        : 'This table is unavailable.');
    }
    return table;
  }
}

Injectable()(ReservationsService);
Reflect.defineMetadata('design:paramtypes', [InMemoryStoreService, TablesService], ReservationsService);

module.exports = { ReservationsService };
