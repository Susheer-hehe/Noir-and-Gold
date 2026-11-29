'use strict';
/**
 * Auth Module — JWT authentication against the shared user store.
 */
const { Module }                  = require('@nestjs/common');
const { JwtModule }               = require('@nestjs/jwt');
const { PassportModule }          = require('@nestjs/passport');
const { ConfigModule, ConfigService } = require('@nestjs/config');
const { AuthController }          = require('./auth.controller');
const { AuthService }             = require('./auth.service');
const { JwtStrategy }             = require('./jwt.strategy');
const { UsersModule }             = require('../users/users.module');
const { StoreModule }             = require('../store/store.module');

class AuthModule {}

Module({
  imports: [
    StoreModule,
    UsersModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports:    [ConfigModule],
      inject:     [ConfigService],
      useFactory: (configService) => ({
        secret:      configService.get('jwt.secret'),
        signOptions: { expiresIn: configService.get('jwt.expiresIn') || '7d' },
      }),
    }),
  ],
  controllers: [AuthController],
  providers:   [AuthService, JwtStrategy],
  exports:     [AuthService, JwtModule],
})(AuthModule);

module.exports = { AuthModule };
