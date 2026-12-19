'use strict';

const { Global, Module } = require('@nestjs/common');
const { ConfigModule } = require('@nestjs/config');
const { PostgresService } = require('./postgres.service');

class DatabaseModule {}

Module({
  imports: [ConfigModule],
  providers: [PostgresService],
  exports: [PostgresService],
})(DatabaseModule);
Global()(DatabaseModule);

module.exports = { DatabaseModule };
