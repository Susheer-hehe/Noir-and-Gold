'use strict';

const { Module } = require('@nestjs/common');
const { StoreModule } = require('../store/store.module');
const { TablesController } = require('./tables.controller');
const { TablesService } = require('./tables.service');

class TablesModule {}

Module({
  imports: [StoreModule],
  controllers: [TablesController],
  providers: [TablesService],
  exports: [TablesService],
})(TablesModule);

module.exports = { TablesModule };
