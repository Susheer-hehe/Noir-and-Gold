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
 *   MenuModule          — GET /api/menu?course=&tag=  (Member 3)
 *   PromotionsModule    — GET /api/promotions         (Member 3)
 *   EventsModule        — /api/events                 (Member 3)
 *   PaymentsModule      — POST /api/payments/create-intent  (Member 3)
 *   AdminModule         — /api/admin/*                (Member 3)
 */
require('reflect-metadata');

const { Module }       = require('@nestjs/common');
const { ConfigModule } = require('@nestjs/config');
const configuration    = require('./config/configuration');

const { HealthModule }       = require('./health/health.module');
const { StoreModule }        = require('./store/store.module');
const { AuthModule }         = require('./auth/auth.module');
const { UsersModule }        = require('./users/users.module');
const { FavouritesModule }   = require('./favourites/favourites.module');
const { ReviewsModule }      = require('./reviews/reviews.module');
const { ReservationsModule } = require('./reservations/reservations.module');
const { OrdersModule }       = require('./orders/orders.module');
// Member 3 modules
const { MenuModule }         = require('./menu/menu.module');
const { PromotionsModule }   = require('./promotions/promotions.module');
const { EventsModule }       = require('./events/events.module');
const { PaymentsModule }     = require('./payments/payments.module');
const { AdminModule }        = require('./admin/admin.module');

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
    // Member 3
    MenuModule,
    PromotionsModule,
    EventsModule,
    PaymentsModule,
    AdminModule,
  ],
})(AppModule);

module.exports = { AppModule };
