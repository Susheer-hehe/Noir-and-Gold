'use strict';
/**
 * Users Controller
 * Thin controller delegating all business logic to UsersService.
 */
const {
  Controller,
  Get,
  Patch,
  Delete,
  Body,
  UseGuards,
} = require('@nestjs/common');
const { UsersService } = require('./users.service');
const { UpdateProfileDto } = require('./dto/update-profile.dto');
const { JwtAuthGuard } = require('../common/guards/jwt-auth.guard');
const { RolesGuard } = require('../common/guards/roles.guard');
const { Roles } = require('../common/decorators/roles.decorator');
const { CurrentUser } = require('../common/decorators/current-user.decorator');
const { ROLES } = require('../common/constants');

class UsersController {
  constructor(usersService) {
    this.usersService = usersService;
  }

  async getProfile(user) {
    return this.usersService.getProfile(user.userId);
  }

  async updateProfile(user, updateDto) {
    return this.usersService.updateProfile(user.userId, updateDto);
  }

  async deleteAccount(user) {
    return this.usersService.deleteAccount(user.userId);
  }

  async getBookingHistory(user) {
    return this.usersService.getBookingHistory(user.userId);
  }

  async getAllUsers() {
    return this.usersService.findAllForAdmin();
  }
}

Controller('users')(UsersController);
Reflect.defineMetadata('design:paramtypes', [UsersService], UsersController);

// GET /api/users/profile
{
  const desc = Object.getOwnPropertyDescriptor(UsersController.prototype, 'getProfile');
  Get('profile')(UsersController.prototype, 'getProfile', desc);
  UseGuards(JwtAuthGuard)(UsersController.prototype, 'getProfile', desc);
  CurrentUser()(UsersController.prototype, 'getProfile', 0);
}

// PATCH /api/users/profile
{
  const desc = Object.getOwnPropertyDescriptor(UsersController.prototype, 'updateProfile');
  Patch('profile')(UsersController.prototype, 'updateProfile', desc);
  UseGuards(JwtAuthGuard)(UsersController.prototype, 'updateProfile', desc);
  CurrentUser()(UsersController.prototype, 'updateProfile', 0);
  Body()(UsersController.prototype, 'updateProfile', 1);
  Reflect.defineMetadata('design:paramtypes', [Object, UpdateProfileDto], UsersController.prototype, 'updateProfile');
}

// DELETE /api/users/profile
{
  const desc = Object.getOwnPropertyDescriptor(UsersController.prototype, 'deleteAccount');
  Delete('profile')(UsersController.prototype, 'deleteAccount', desc);
  UseGuards(JwtAuthGuard)(UsersController.prototype, 'deleteAccount', desc);
  CurrentUser()(UsersController.prototype, 'deleteAccount', 0);
}

// GET /api/users/bookings
{
  const desc = Object.getOwnPropertyDescriptor(UsersController.prototype, 'getBookingHistory');
  Get('bookings')(UsersController.prototype, 'getBookingHistory', desc);
  UseGuards(JwtAuthGuard)(UsersController.prototype, 'getBookingHistory', desc);
  CurrentUser()(UsersController.prototype, 'getBookingHistory', 0);
}

// GET /api/users (Admin only)
{
  const desc = Object.getOwnPropertyDescriptor(UsersController.prototype, 'getAllUsers');
  Get()(UsersController.prototype, 'getAllUsers', desc);
  UseGuards(JwtAuthGuard, RolesGuard)(UsersController.prototype, 'getAllUsers', desc);
  Roles(ROLES.ADMIN)(UsersController.prototype, 'getAllUsers', desc);
}

module.exports = { UsersController };
