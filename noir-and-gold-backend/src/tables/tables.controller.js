'use strict';

const { BadRequestException, Controller, Get, Query } = require('@nestjs/common');
const { isISO8601 } = require('class-validator');
const { TablesService } = require('./tables.service');

class TablesController {
  constructor(tablesService) {
    this.tablesService = tablesService;
  }

  listTables(date, time, partySize) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !isISO8601(date, { strict: true })) {
      throw new BadRequestException('date must be a valid calendar date in YYYY-MM-DD format.');
    }
    if (typeof time !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      throw new BadRequestException('time must be in 24-hour HH:mm format.');
    }

    if (partySize !== undefined && (typeof partySize !== 'string' || !/^[1-9]\d*$/.test(partySize) || !Number.isSafeInteger(Number(partySize))))
      throw new BadRequestException('partySize must be a positive integer.');
    return this.tablesService.listTables(date, time, false, partySize === undefined ? undefined : Number(partySize));
  }
}

Controller('tables')(TablesController);
Reflect.defineMetadata('design:paramtypes', [TablesService], TablesController);
const prototype = TablesController.prototype;
Get()(prototype, 'listTables', Object.getOwnPropertyDescriptor(prototype, 'listTables'));
Query('date')(prototype, 'listTables', 0);
Query('time')(prototype, 'listTables', 1);

Query('partySize')(prototype, 'listTables', 2);

module.exports = { TablesController };
