'use strict';
/**
 * Application-wide constants.
 * Import specific keys as needed: const { ROLES, RESERVATION_STATUS } = require('./constants');
 */

const ROLES = Object.freeze({
  GUEST:  'guest',   // walk-in / unregistered (kept for guest bookings, not user accounts)
  MEMBER: 'member',  // registered restaurant member
  ADMIN:  'admin',
});

const RESERVATION_STATUS = Object.freeze({
  CONFIRMED:  'confirmed',
  SEATED:     'seated',
  COMPLETED:  'completed',
  CANCELLED:  'cancelled',
  NO_SHOW:    'no_show',
});

/** Which transitions are legally allowed for each status */
const VALID_STATUS_TRANSITIONS = Object.freeze({
  confirmed: ['seated', 'cancelled', 'no_show'],
  seated:    ['completed', 'no_show'],
  completed: [],
  cancelled: [],
  no_show:   [],
});

const RESTAURANT_ZONES = Object.freeze({
  GRAND_ENTRANCE:    'Grand Entrance / Portico',
  OBSIDIAN_LOUNGE:   'Obsidian Cocktail Lounge',
  MAIN_DINING_VAULT: 'Main Dining Vault',
  CHEFS_VIP_VAULT:   "Chef's VIP Vault",
  SKYLINE_TERRACE:   'Skyline Terrace',
});

/** Zones that can host private events */
const PRIVATE_EVENT_VENUES = Object.freeze([
  RESTAURANT_ZONES.CHEFS_VIP_VAULT,
  RESTAURANT_ZONES.SKYLINE_TERRACE,
]);

const MENU_COURSES = Object.freeze({
  STARTER:  'starter',
  MAIN:     'main',
  DESSERT:  'dessert',
  BEVERAGE: 'beverage',
});

const DIETARY_TAGS = Object.freeze({
  VEGETARIAN:  'vegetarian',
  VEGAN:       'vegan',
  GLUTEN_FREE: 'gluten-free',
  HALAL:       'halal',
});

const STAFF_ROLES = Object.freeze({
  SERVER:    'server',
  CHEF:      'chef',
  HOST:      'host',
  MANAGER:   'manager',
  SOMMELIER: 'sommelier',
});

const EVENT_STATUS = Object.freeze({
  APPROVED: 'approved',
  PENDING:   'pending',
  CONFIRMED: 'confirmed',
  DECLINED:  'declined',
  WITHDRAWN: 'withdrawn',
});

const PAYMENT_STATUS = Object.freeze({
  PENDING:  'pending',
  PAID:     'paid',
  REFUNDED: 'refunded',
  FAILED:   'failed',
});

/** Number of days a guest may edit their own review after submission */
const REVIEW_EDIT_WINDOW_DAYS = 7;

module.exports = {
  ROLES,
  RESERVATION_STATUS,
  VALID_STATUS_TRANSITIONS,
  RESTAURANT_ZONES,
  PRIVATE_EVENT_VENUES,
  MENU_COURSES,
  DIETARY_TAGS,
  STAFF_ROLES,
  EVENT_STATUS,
  PAYMENT_STATUS,
  REVIEW_EDIT_WINDOW_DAYS,
};
