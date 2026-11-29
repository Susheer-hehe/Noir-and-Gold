'use strict';
/**
 * Root Application Module.
 *
 * Active modules:
 *   HealthModule        — GET /api/health
 *   StoreModule         — global InMemoryStoreService (shared data layer)
 *   AuthModule          — POST /api/auth/register, POST /api/auth/login, GET /api/auth/me
 *   UsersModule         — GET/PATCH/DELETE /api/users/profile, GET /api/users/bookings
 *   FavouritesModule    — GET/POST/PATCH/DELETE /api/menu/favourites
 *   ReviewsModule       — POST/GET /api/reviews
 *   ReservationsModule  — /api/reservations and GET /api/tables
 *   OrdersModule        — POST /api/orders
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
const { ReservationsModule } = require('./reservations/reservations.module');
const { OrdersModule }        = require('./orders/orders.module');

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
    ReservationsModule,
    OrdersModule,
  ],
})(AppModule);

module.exports = { AppModule };
