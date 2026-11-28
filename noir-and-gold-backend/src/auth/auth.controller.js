'use strict';
/**
 * Auth Controller
 * Thin controller — delegates all logic to AuthService.
 * Endpoints:
 *   POST /api/auth/register
 *   POST /api/auth/login
 *   GET  /api/auth/me
 *   POST /api/auth/change-password
 */
const {
  Controller,
  Post,
  Get,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
} = require('@nestjs/common');
const { AuthService } = require('./auth.service');
const { RegisterDto } = require('./dto/register.dto');
const { LoginDto } = require('./dto/login.dto');
const { ChangePasswordDto } = require('./dto/change-password.dto');
const { JwtAuthGuard } = require('../common/guards/jwt-auth.guard');
const { CurrentUser } = require('../common/decorators/current-user.decorator');

class AuthController {
  constructor(authService) {
    this.authService = authService;
  }

  async register(registerDto) {
    return this.authService.register(registerDto);
  }

  async login(loginDto) {
    return this.authService.login(loginDto);
  }

  async getMe(user) {
    return this.authService.getMe(user.userId);
  }

  async changePassword(user, changePasswordDto) {
    return this.authService.changePassword(user.userId, changePasswordDto);
  }
}

Controller('auth')(AuthController);
Reflect.defineMetadata('design:paramtypes', [AuthService], AuthController);

// POST /api/auth/register
{
  const desc = Object.getOwnPropertyDescriptor(AuthController.prototype, 'register');
  Post('register')(AuthController.prototype, 'register', desc);
  Body()(AuthController.prototype, 'register', 0);
  Reflect.defineMetadata('design:paramtypes', [RegisterDto], AuthController.prototype, 'register');
}

// POST /api/auth/login
{
  const desc = Object.getOwnPropertyDescriptor(AuthController.prototype, 'login');
  Post('login')(AuthController.prototype, 'login', desc);
  HttpCode(HttpStatus.OK)(AuthController.prototype, 'login', desc);
  Body()(AuthController.prototype, 'login', 0);
  Reflect.defineMetadata('design:paramtypes', [LoginDto], AuthController.prototype, 'login');
}

// GET /api/auth/me
{
  const desc = Object.getOwnPropertyDescriptor(AuthController.prototype, 'getMe');
  Get('me')(AuthController.prototype, 'getMe', desc);
  UseGuards(JwtAuthGuard)(AuthController.prototype, 'getMe', desc);
  CurrentUser()(AuthController.prototype, 'getMe', 0);
}

// POST /api/auth/change-password
{
  const desc = Object.getOwnPropertyDescriptor(AuthController.prototype, 'changePassword');
  Post('change-password')(AuthController.prototype, 'changePassword', desc);
  HttpCode(HttpStatus.OK)(AuthController.prototype, 'changePassword', desc);
  UseGuards(JwtAuthGuard)(AuthController.prototype, 'changePassword', desc);
  CurrentUser()(AuthController.prototype, 'changePassword', 0);
  Body()(AuthController.prototype, 'changePassword', 1);
  Reflect.defineMetadata('design:paramtypes', [Object, ChangePasswordDto], AuthController.prototype, 'changePassword');
}

module.exports = { AuthController };
