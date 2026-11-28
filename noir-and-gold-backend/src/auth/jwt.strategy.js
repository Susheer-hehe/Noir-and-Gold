'use strict';
/**
 * JWT Passport Strategy
 * Reads JWT_SECRET from ConfigService — never hardcoded.
 * Validates the token payload ({ sub, role }) and attaches { userId, role } to req.user.
 */
const { Injectable, UnauthorizedException } = require('@nestjs/common');
const { PassportStrategy } = require('@nestjs/passport');
const { ExtractJwt, Strategy } = require('passport-jwt');
const { ConfigService } = require('@nestjs/config');

class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(configService) {
    const secret = configService.get('jwt.secret');
    if (!secret) {
      throw new Error('JWT_SECRET environment variable is not defined.');
    }
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  async validate(payload) {
    if (!payload || !payload.sub || !payload.role) {
      throw new UnauthorizedException('Invalid token payload.');
    }
    return {
      userId: payload.sub,
      role: payload.role,
    };
  }
}

Injectable()(JwtStrategy);
Reflect.defineMetadata('design:paramtypes', [ConfigService], JwtStrategy);

module.exports = { JwtStrategy };
