'use strict';

const { isISO8601 } = require('class-validator');
const { Injectable, BadRequestException } = require('@nestjs/common');
const { PostgresService } = require('../database/postgres.service');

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
    const { rows } = await client.query(
      `SELECT EXISTS (SELECT 1 FROM reservations WHERE table_id=$1 AND reservation_date=$2::date
       AND reservation_time=$3::time AND status IN ('confirmed','seated') AND ($4::text IS NULL OR booking_ref<>$4))
       OR EXISTS (SELECT 1 FROM event_requests WHERE venue=$5 AND preferred_date=$2::date
       AND preferred_time=$3::time AND status IN ('approved','confirmed') AND NOT is_deleted) AS reserved`,
      [table.id, date, time, ignoredBookingRef || null, table.zone],
    );
    if (rows[0].reserved) return 'reserved';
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
    const { rows } = await this.database.query(
      `
      SELECT t.*, CASE
        WHEN t.is_under_maintenance THEN 'maintenance'
        WHEN r.status='seated' OR ($4::boolean AND EXISTS (
          SELECT 1 FROM reservations active WHERE active.table_id=t.id
          AND active.reservation_date=$1::date AND active.status='seated'
        )) THEN 'occupied'
        WHEN r.status='confirmed' OR EXISTS (
          SELECT 1 FROM event_requests e WHERE e.venue=t.zone AND e.preferred_date=$1::date
          AND e.preferred_time=$2::time AND e.status IN ('approved','confirmed') AND NOT e.is_deleted
        ) THEN 'reserved'
        WHEN NOT t.is_available THEN 'unavailable'
        ELSE 'available' END AS status
      FROM restaurant_tables t
      LEFT JOIN reservations r ON r.table_id=t.id AND r.reservation_date=$1::date
        AND r.reservation_time=$2::time AND r.status IN ('confirmed','seated')
      WHERE $3::boolean OR NOT t.is_under_maintenance ORDER BY t.number`,
      [date, time, admin, live],
    );
    const matches = partySize === undefined ? rows : rows.filter(row => row.status === 'available' && row.capacity >= partySize);
    return matches.map((row) => {
      const table = mapTable(row);
      if (admin) return { ...table, status: row.status };
      const { isAvailable, isUnderMaintenance, ...publicTable } = table;
      return { ...publicTable, status: row.status };
    });
  }
}

Injectable()(TablesService);
Reflect.defineMetadata('design:paramtypes', [PostgresService], TablesService);
module.exports = { TablesService, mapTable };
