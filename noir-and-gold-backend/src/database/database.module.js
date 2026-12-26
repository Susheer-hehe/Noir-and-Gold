'use strict';

const { Global, Module } = require('@nestjs/common');
const { ConfigModule } = require('@nestjs/config');
const { PrismaService } = require('./prisma.service');

class DatabaseModule {}

Module({
  imports: [ConfigModule],
  providers: [PrismaService],
  exports: [PrismaService],
})(DatabaseModule);
Global()(DatabaseModule);

module.exports = { DatabaseModule };
