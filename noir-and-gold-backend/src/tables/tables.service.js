'use strict';

const { Injectable } = require('@nestjs/common');
const { RESERVATION_STATUS } = require('../common/constants');
const { InMemoryStoreService } = require('../store/in-memory-store.service');

class TablesService {
  constructor(store) {
    this.store = store;
  }

  getTableStatus(table, date, time, ignoredBookingRef) {
    const isReserved = this.store.reservations.some((reservation) =>
      reservation.tableId === table.id && reservation.date === date && reservation.time === time &&
      reservation.status !== RESERVATION_STATUS.CANCELLED &&
      (ignoredBookingRef === undefined || reservation.bookingRef !== ignoredBookingRef),
    );

    if (isReserved || this.store.hasConfirmedEventAt(table.zone, date, time)) return 'reserved';
    if (!table.isAvailable || table.isUnderMaintenance) return 'unavailable';
    return 'available';
  }

  listTables(date, time) {
    return this.store.tables.map((table) => {
      const { id, number, zone, capacity, minimumSpend, coordinates } = table;
      const status = this.getTableStatus(table, date, time);
      return { id, number, zone, capacity, minimumSpend, coordinates: { ...coordinates }, status };
    });
  }
}

Injectable()(TablesService);
Reflect.defineMetadata('design:paramtypes', [InMemoryStoreService], TablesService);

module.exports = { TablesService };
