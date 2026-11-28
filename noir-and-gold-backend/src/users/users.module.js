'use strict';
const { Module } = require('@nestjs/common');
const { UsersController } = require('./users.controller');
const { UsersService } = require('./users.service');
const { UsersRepository } = require('./users.repository');

class UsersModule {}

Module({
  controllers: [UsersController],
  providers: [UsersService, UsersRepository],
  exports: [UsersService],
})(UsersModule);

module.exports = { UsersModule };
