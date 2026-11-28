'use strict';
/**
 * OptionalJwtAuthGuard
 *
 * Used on public routes (reservations, orders) where:
 *   • A valid JWT   → req.user = { userId, role }
 *   • No JWT / bad JWT → req.user = null   (never throws 401)
 *
 * Usage:
 *   @UseGuards(OptionalJwtAuthGuard)
 *   createReservation(@CurrentUser() user) {
 *     // user is { userId, role } or null
 *   }
 */

const { Injectable } = require('@nestjs/common');
const { AuthGuard } = require('@nestjs/passport');

class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  // Override handleRequest so it NEVER throws on missing/invalid tokens
  handleRequest(err, user) {
    // If token is absent or invalid, just return null — no exception
    return user || null;
  }

  // canActivate must also suppress passport errors from the base class
  async canActivate(context) {
    try {
      await super.canActivate(context);
    } catch {
      // Swallow any auth error – the route is public
    }
    return true;
  }
}

Injectable()(OptionalJwtAuthGuard);

module.exports = { OptionalJwtAuthGuard };
