'use strict';

const { Module } = require('@nestjs/common');
const { DatabaseModule } = require('../database/database.module');
const { TablesController } = require('./tables.controller');
const { TablesService } = require('./tables.service');

class TablesModule {}

Module({
  imports: [DatabaseModule],
  controllers: [TablesController],
  providers: [TablesService],
  exports: [TablesService],
})(TablesModule);

module.exports = { TablesModule };
