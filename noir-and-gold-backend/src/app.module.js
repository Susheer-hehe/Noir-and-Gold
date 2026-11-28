'use strict';
/**
 * Root Application Module — Member 1 scope only.
 *
 * Active modules:
 *   HealthModule        — GET /api/health
 *   StoreModule         — global InMemoryStoreService (shared data layer)
 *   AuthModule          — POST /api/auth/register, POST /api/auth/login, GET /api/auth/me
 *   UsersModule         — GET/PATCH/DELETE /api/users/profile, GET /api/users/bookings
 *   FavouritesModule    — GET/POST/PATCH/DELETE /api/menu/favourites
 *   ReviewsModule       — POST/GET /api/reviews
 *
 * Member 2 & 3 modules (tables, reservations, menu, promotions,
 * staff, private-events, payments, notifications) are NOT imported here.
 * They will be integrated by those team members in their own branches.
 */
require('reflect-metadata');

const { Module }       = require('@nestjs/common');
const { ConfigModule } = require('@nestjs/config');
const configuration    = require('./config/configuration');

const { HealthModule }     = require('./health/health.module');
const { StoreModule }      = require('./store/store.module');
const { AuthModule }       = require('./auth/auth.module');
const { UsersModule }      = require('./users/users.module');
const { FavouritesModule } = require('./favourites/favourites.module');
const { ReviewsModule }    = require('./reviews/reviews.module');

class AppModule {}

Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal:    true,
      load:        [configuration],
      envFilePath: '.env',
    }),
    StoreModule,
    HealthModule,
    AuthModule,
    UsersModule,
    FavouritesModule,
    ReviewsModule,
  ],
})(AppModule);

module.exports = { AppModule };
