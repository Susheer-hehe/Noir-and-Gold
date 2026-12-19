'use strict';
/**
 * JWT Passport Strategy
 * Reads JWT_SECRET from ConfigService — never hardcoded.
 * Resolves the active account from the token subject and attaches its current role.
 */
const { Injectable, UnauthorizedException } = require('@nestjs/common');
const { PassportStrategy } = require('@nestjs/passport');
const { ExtractJwt, Strategy } = require('passport-jwt');
const { ConfigService } = require('@nestjs/config');
const { UsersRepository } = require('../users/users.repository');

class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(configService, usersRepository) {
    const secret = configService.get('jwt.secret');
    if (!secret) {
      throw new Error('JWT_SECRET environment variable is not defined.');
    }
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
    this.usersRepository = usersRepository;
  }

  async validate(payload) {
    if (typeof payload?.sub !== 'string' || !payload.sub || typeof payload.role !== 'string' || !payload.role) {
      throw new UnauthorizedException('Invalid token payload.');
    }
    const user = await this.usersRepository.findById(payload.sub);
    if (!user) throw new UnauthorizedException('User account is unavailable.');

    return {
      userId: user.id,
      role: user.role,
    };
  }
}

Injectable()(JwtStrategy);
Reflect.defineMetadata('design:paramtypes', [ConfigService, UsersRepository], JwtStrategy);

module.exports = { JwtStrategy };
