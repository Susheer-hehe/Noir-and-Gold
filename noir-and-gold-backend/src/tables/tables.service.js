'use strict';

const { isISO8601 } = require('class-validator');
const { Injectable, BadRequestException } = require('@nestjs/common');
const { PrismaService } = require('../database/prisma.service');

const { asTime } = require('../database/records');
function eventSlot(date, time) {
  return {
    preferred_date: new Date(date),
    preferred_time: asTime(time),
    status: { in: ['approved', 'confirmed'] },
    is_deleted: false,
  };
}
const mapTable = (r) => ({
  id: r.id,
  number: r.number,
  zone: r.zone,
  capacity: r.capacity,
  minimumSpend: Number(r.minimum_spend),
  coordinates: r.coordinates,
  isAvailable: r.is_available,
  isUnderMaintenance: r.is_under_maintenance,
});

class TablesService {
  constructor(database) {
    this.database = database;
  }

  async getTableStatus(table, date, time, ignoredBookingRef, client = this.database) {
    const reservation = await client.reservations.findFirst({
      where: {
        table_id: table.id,
        reservation_date: new Date(date),
        reservation_time: asTime(time),
        status: { in: ['confirmed', 'seated'] },
        booking_ref: ignoredBookingRef ? { not: ignoredBookingRef } : undefined,
      },
      select: { id: true },
    });
    if (
      reservation ||
      (await client.event_requests.findFirst({
        where: { ...eventSlot(date, time), venue: table.zone },
        select: { id: true },
      }))
    )
      return 'reserved';
    if (!table.isAvailable || table.isUnderMaintenance) return 'unavailable';
    return 'available';
  }

  async listTables(date, time, admin = false, partySize) {
    const live = date === undefined && time === undefined && admin;
    if (live) {
      const now = new Date(Date.now() + 5 * 3600000).toISOString();
      date = now.slice(0, 10);
      time = now.slice(11, 16);
    }
    if (
      typeof date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !isISO8601(date, { strict: true }) ||
      typeof time !== 'string' ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)
    )
      throw new BadRequestException('Provide a date (YYYY-MM-DD) and time (HH:mm).');
    // Read the floor and private events from the same point in time.
    const [tables, events] = await this.database.$transaction(
      [
        this.database.restaurant_tables.findMany({
          where: { is_under_maintenance: admin ? undefined : false },
          orderBy: { number: 'asc' },
          include: {
            reservations: {
              where: {
                reservation_date: new Date(date),
                OR: [
                  { status: 'seated', reservation_time: live ? undefined : asTime(time) },
                  { status: 'confirmed', reservation_time: asTime(time) },
                ],
              },
              select: { status: true },
            },
          },
        }),
        this.database.event_requests.findMany({ where: eventSlot(date, time), select: { venue: true } }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );
    const venues = new Set(events.map((e) => e.venue));
    const rows = tables.map((table) => {
      let status = table.is_available ? 'available' : 'unavailable';
      if (table.reservations.length || venues.has(table.zone)) status = 'reserved';
      if (table.reservations.some((r) => r.status === 'seated')) status = 'occupied';
      if (table.is_under_maintenance) status = 'maintenance';
      return { ...table, status };
    });
    const matches =
      partySize === undefined
        ? rows
        : rows.filter((row) => row.status === 'available' && row.capacity >= partySize);
    return matches.map((row) => {
      const table = mapTable(row);
      if (admin) return { ...table, status: row.status };
      const { isAvailable, isUnderMaintenance, ...publicTable } = table;
      return { ...publicTable, status: row.status };
    });
  }
}

Injectable()(TablesService);
Reflect.defineMetadata('design:paramtypes', [PrismaService], TablesService);
module.exports = { TablesService, mapTable };
