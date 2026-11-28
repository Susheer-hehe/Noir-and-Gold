'use strict';
/**
 * Auth Module — updated to import StoreModule so AuthService can reference
 * the shared InMemoryStoreService via UsersModule → UsersRepository.
 */
const { Module }                  = require('@nestjs/common');
const { JwtModule }               = require('@nestjs/jwt');
const { PassportModule }          = require('@nestjs/passport');
const { ConfigModule, ConfigService } = require('@nestjs/config');
const { AuthController }          = require('./auth.controller');
const { AuthService }             = require('./auth.service');
const { JwtStrategy }             = require('./jwt.strategy');
const { UsersModule }             = require('../users/users.module');

class AuthModule {}

Module({
  imports: [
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
