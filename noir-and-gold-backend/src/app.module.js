'use strict';
/**
 * Root Application Module — Phase 1
 *
 * Only ConfigModule and HealthModule are active.
 * Feature modules will be imported as each Phase completes.
 */
const { Module }       = require('@nestjs/common');
const { ConfigModule } = require('@nestjs/config');
const configuration    = require('./config/configuration');

const { HealthModule }        = require('./health/health.module');
const { AuthModule }          = require('./auth/auth.module');
const { UsersModule }         = require('./users/users.module');
const { TablesModule }        = require('./tables/tables.module');
const { ReservationsModule }  = require('./reservations/reservations.module');
const { MenuModule }          = require('./menu/menu.module');
const { FavouritesModule }    = require('./favourites/favourites.module');
const { ReviewsModule }       = require('./reviews/reviews.module');
const { PrivateEventsModule } = require('./private-events/private-events.module');
const { StaffModule }         = require('./staff/staff.module');
const { PromotionsModule }    = require('./promotions/promotions.module');
const { PaymentsModule }      = require('./payments/payments.module');
const { NotificationsModule } = require('./notifications/notifications.module');

class AppModule {}

Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal:   true,
      load:       [configuration],
      envFilePath: '.env',
    }),
    HealthModule,
    // ── Phase 2+ modules (stubs active, full implementation pending) ────────
    AuthModule,
    UsersModule,
    TablesModule,
    ReservationsModule,
    MenuModule,
    FavouritesModule,
    ReviewsModule,
    PrivateEventsModule,
    StaffModule,
    PromotionsModule,
    PaymentsModule,
    NotificationsModule,
  ],
})(AppModule);

module.exports = { AppModule };
