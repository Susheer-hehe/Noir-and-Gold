'use strict';
/**
 * Auth Service
 * Handles registration, login, bcrypt password hashing/comparison,
 * JWT generation (containing only user ID & role), and password changes.
 */
const {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
} = require('@nestjs/common');
const { JwtService } = require('@nestjs/jwt');
const bcrypt = require('bcrypt');
const { UsersService } = require('../users/users.service');
const { ROLES } = require('../common/constants');

const { MailService } = require('../mail/mail.service');
const BCRYPT_ROUNDS = 12;

class AuthService {
  constructor(usersService, jwtService, mail) {
    this.mail = mail;
    this.usersService = usersService;
    this.jwtService = jwtService;
  }

  signToken(userId, role) {
    // Payload contains only user ID (sub) and role — no sensitive fields
    return this.jwtService.sign({ sub: userId, role });
  }

  async register(registerDto) {
    const existing = await this.usersService.findByEmail(registerDto.email);
    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(registerDto.password, BCRYPT_ROUNDS);

    const user = await this.usersService.create({
      fullName: registerDto.fullName,
      email: registerDto.email,
      passwordHash,
      role: ROLES.MEMBER,
      dietaryPreference: registerDto.dietaryPreference,
      seatingPreference: registerDto.seatingPreference,
    });

    const accessToken = this.signToken(user.id, user.role);
    void this.mail.sendWelcome(user);

    return {
      accessToken,
      user,
    };
  }

  async login(loginDto) {
    const user = await this.usersService.findByEmail(loginDto.email);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const isMatch = await bcrypt.compare(loginDto.password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const accessToken = this.signToken(user.id, user.role);

    return {
      accessToken,
      user: this.usersService.toPublicUser(user),
    };
  }

  async getMe(userId) {
    return this.usersService.getProfile(userId);
  }

  async changePassword(userId, changePasswordDto) {
    const user = await this.usersService.findById(userId);

    const isCurrentValid = await bcrypt.compare(
      changePasswordDto.currentPassword,
      user.passwordHash,
    );
    if (!isCurrentValid) {
      throw new UnauthorizedException('Current password is incorrect.');
    }

    if (changePasswordDto.currentPassword === changePasswordDto.newPassword) {
      throw new BadRequestException('New password must be different from the current password.');
    }

    const newHash = await bcrypt.hash(changePasswordDto.newPassword, BCRYPT_ROUNDS);
    await this.usersService.updatePasswordHash(userId, newHash);

    return { message: 'Password updated successfully.' };
  }
}

Injectable()(AuthService);
Reflect.defineMetadata('design:paramtypes', [UsersService, JwtService, MailService], AuthService);

module.exports = { AuthService };
