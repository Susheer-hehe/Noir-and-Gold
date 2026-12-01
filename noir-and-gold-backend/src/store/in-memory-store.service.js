'use strict';
/**
 * InMemoryStoreService  — Global singleton data store (Member 1)
 *
 * Pre-seeded with:
 *   • Configured administrator and optional development demo users
 *   • 13 tables across 5 zones (matching the 3-D layout)
 *   • 25 menu items (starters, mains, desserts, beverages)
 *   • Empty arrays for reservations, orders, reviews, eventRequests, staff, promotions
 *
 * OTHER modules (Member 2, Member 3) import this service and work against
 * the same in-memory arrays – no separate repositories needed.
 */

const { ConflictException, Injectable } = require('@nestjs/common');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcrypt');
const { EVENT_STATUS } = require('../common/constants');

// ── Seed helpers ─────────────────────────────────────────────────────────────

function makeUser(overrides) {
  const now = new Date().toISOString();
  return {
    id: uuidv4(),
    fullName: '',
    email: '',
    passwordHash: '',
    role: 'member',           // 'admin' | 'member'
    dietaryPreference: null,
    seatingPreference: null,
    favourites: [],           // array of { menuItemId, note, savedAt }
    isActive: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeTable(overrides) {
  return {
    id: `table-${overrides.number}`,
    number: overrides.number,
    zone: overrides.zone,
    capacity: overrides.capacity,
    minimumSpend: overrides.minimumSpend,
    coordinates: overrides.coordinates,   // { x, y, z }
    isAvailable: true,
    isUnderMaintenance: false,
    ...overrides,
  };
}

function makeMenuItem(overrides) {
  return {
    id: `menu-${overrides.slug}`,
    name: '',
    slug: '',
    description: '',
    course: 'main',           // starter | main | dessert | beverage
    price: 0,
    memberDiscountPercent: 0, // 0 = no discount
    dietaryTags: [],          // vegetarian | vegan | gluten-free | halal
    isAvailable: true,
    isDeleted: false,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

// ── Zones ─────────────────────────────────────────────────────────────────────
const ZONES = {
  ENTRANCE: 'Grand Entrance / Portico',
  MAIN: 'Main Dining Vault',
  BAR: 'Obsidian Cocktail Lounge',
  VIP: "Chef's VIP Vault",
  TERRACE: 'Skyline Terrace',
};

// ── Tables seed (13 tables) ───────────────────────────────────────────────────
const TABLES_SEED = [
  // Grand Entrance / Portico (2 tables)
  makeTable({ number: 1, zone: ZONES.ENTRANCE, capacity: 2,  minimumSpend: 80,  coordinates: { x: 1, y: 0, z: 1 } }),
  makeTable({ number: 2, zone: ZONES.ENTRANCE, capacity: 4,  minimumSpend: 120, coordinates: { x: 2, y: 0, z: 1 } }),
  // Main Dining Vault (5 tables)
  makeTable({ number: 3, zone: ZONES.MAIN,     capacity: 4,  minimumSpend: 150, coordinates: { x: 3, y: 0, z: 2 } }),
  makeTable({ number: 4, zone: ZONES.MAIN,     capacity: 6,  minimumSpend: 200, coordinates: { x: 4, y: 0, z: 2 } }),
  makeTable({ number: 5, zone: ZONES.MAIN,     capacity: 4,  minimumSpend: 150, coordinates: { x: 5, y: 0, z: 2 } }),
  makeTable({ number: 6, zone: ZONES.MAIN,     capacity: 8,  minimumSpend: 300, coordinates: { x: 6, y: 0, z: 2 } }),
  makeTable({ number: 7, zone: ZONES.MAIN,     capacity: 2,  minimumSpend: 100, coordinates: { x: 7, y: 0, z: 2 } }),
  // Obsidian Cocktail Lounge / Bar (2 tables)
  makeTable({ number: 8, zone: ZONES.BAR,      capacity: 2,  minimumSpend: 60,  coordinates: { x: 2, y: 0, z: 3 } }),
  makeTable({ number: 9, zone: ZONES.BAR,      capacity: 4,  minimumSpend: 100, coordinates: { x: 3, y: 0, z: 3 } }),
  // Chef's VIP Vault (2 tables)
  makeTable({ number: 10, zone: ZONES.VIP,     capacity: 6,  minimumSpend: 500, coordinates: { x: 5, y: 1, z: 2 } }),
  makeTable({ number: 11, zone: ZONES.VIP,     capacity: 8,  minimumSpend: 700, coordinates: { x: 6, y: 1, z: 2 } }),
  // Skyline Terrace (2 tables)
  makeTable({ number: 12, zone: ZONES.TERRACE, capacity: 4,  minimumSpend: 200, coordinates: { x: 4, y: 2, z: 1 } }),
  makeTable({ number: 13, zone: ZONES.TERRACE, capacity: 6,  minimumSpend: 280, coordinates: { x: 5, y: 2, z: 1 } }),
];

// ── Menu seed (25 items) ──────────────────────────────────────────────────────
const MENU_SEED = [
  // Starters
  makeMenuItem({ slug: 'starter-1', name: 'Black Truffle Arancini',         course: 'starter',  price: 28,  memberDiscountPercent: 15, dietaryTags: ['vegetarian'], description: 'Crispy risotto balls with black truffle and aged parmesan.' }),
  makeMenuItem({ slug: 'starter-2', name: 'Seared Scallop Trilogy',         course: 'starter',  price: 36,  memberDiscountPercent: 0,  dietaryTags: ['gluten-free'], description: 'Pan-seared scallops with cauliflower purée and caviar.' }),
  makeMenuItem({ slug: 'starter-3', name: 'Smoked Duck Pâté',               course: 'starter',  price: 24,  memberDiscountPercent: 10, dietaryTags: ['halal'],     description: 'House-smoked duck pâté with brioche crisps and fig jam.' }),
  makeMenuItem({ slug: 'starter-4', name: 'Garden Veil Caprese',            course: 'starter',  price: 20,  memberDiscountPercent: 0,  dietaryTags: ['vegetarian', 'vegan', 'gluten-free'], description: 'Heirloom tomatoes, plant-based burrata, fresh basil oil.' }),
  makeMenuItem({ slug: 'starter-5', name: 'Foie Gras Medallion',            course: 'starter',  price: 45,  memberDiscountPercent: 20, dietaryTags: ['halal'],     description: 'Pan-seared foie gras on toasted brioche, Sauternes jelly.' }),
  // Mains
  makeMenuItem({ slug: 'main-1',    name: 'Wagyu Beef Tenderloin',          course: 'main',     price: 95,  memberDiscountPercent: 15, dietaryTags: ['halal', 'gluten-free'], description: 'A5 Wagyu, truffle jus, Château potatoes.' }),
  makeMenuItem({ slug: 'main-2',    name: 'Lobster Thermidor',              course: 'main',     price: 85,  memberDiscountPercent: 20, dietaryTags: ['gluten-free'], description: 'Half Maine lobster, cognac cream, gruyère gratin.' }),
  makeMenuItem({ slug: 'main-3',    name: 'Herb-Crusted Rack of Lamb',      course: 'main',     price: 78,  memberDiscountPercent: 15, dietaryTags: ['halal'],     description: 'French-trimmed rack, rosemary jus, root vegetable tian.' }),
  makeMenuItem({ slug: 'main-4',    name: 'Pan-Roasted Sea Bass',           course: 'main',     price: 65,  memberDiscountPercent: 0,  dietaryTags: ['gluten-free'], description: 'Atlantic sea bass, saffron beurre blanc, asparagus.' }),
  makeMenuItem({ slug: 'main-5',    name: 'Wild Mushroom Risotto',          course: 'main',     price: 48,  memberDiscountPercent: 10, dietaryTags: ['vegetarian', 'vegan'], description: 'Arborio rice, porcini broth, shaved black truffle.' }),
  makeMenuItem({ slug: 'main-6',    name: 'Duck Confit à l\'Orange',        course: 'main',     price: 68,  memberDiscountPercent: 0,  dietaryTags: ['halal', 'gluten-free'], description: 'Slow-cooked duck leg, grand marnier glaze, Dauphinoise.' }),
  makeMenuItem({ slug: 'main-7',    name: 'Truffle & Parmesan Gnocchi',     course: 'main',     price: 52,  memberDiscountPercent: 15, dietaryTags: ['vegetarian'], description: 'Pillowy potato gnocchi, white truffle oil, aged parmesan.' }),
  // Desserts
  makeMenuItem({ slug: 'dessert-1', name: 'Valrhona Chocolate Délice',      course: 'dessert',  price: 22,  memberDiscountPercent: 10, dietaryTags: ['vegetarian'], description: 'Dark chocolate mousse, gold leaf, raspberry coulis.' }),
  makeMenuItem({ slug: 'dessert-2', name: 'Crème Brûlée Classique',         course: 'dessert',  price: 18,  memberDiscountPercent: 0,  dietaryTags: ['vegetarian', 'gluten-free'], description: 'Madagascan vanilla custard with caramelised crust.' }),
  makeMenuItem({ slug: 'dessert-3', name: 'Passion Fruit Pavlova',          course: 'dessert',  price: 20,  memberDiscountPercent: 15, dietaryTags: ['vegetarian', 'gluten-free'], description: 'Meringue crown, passion fruit curd, exotic coulis.' }),
  makeMenuItem({ slug: 'dessert-4', name: 'Mille-Feuille Napoleon',         course: 'dessert',  price: 24,  memberDiscountPercent: 0,  dietaryTags: ['vegetarian'], description: 'Caramelised puff pastry, crème pâtissière, berry compote.' }),
  makeMenuItem({ slug: 'dessert-5', name: 'Vegan Dark Matter Tart',         course: 'dessert',  price: 19,  memberDiscountPercent: 10, dietaryTags: ['vegan', 'gluten-free'], description: 'Avocado-chocolate ganache tart, coconut cream.' }),
  // Beverages – Mocktails & Cocktails
  makeMenuItem({ slug: 'bev-1',     name: 'Noir Negroni',                   course: 'beverage', price: 18,  memberDiscountPercent: 20, dietaryTags: ['vegan'],     description: 'Campari, vermouth rosso, gin, activated charcoal ice.' }),
  makeMenuItem({ slug: 'bev-2',     name: 'Gold Rush Sour',                 course: 'beverage', price: 16,  memberDiscountPercent: 20, dietaryTags: ['vegan'],     description: 'Bourbon, honey syrup, lemon, edible gold flake.' }),
  makeMenuItem({ slug: 'bev-3',     name: 'Truffle Old Fashioned',          course: 'beverage', price: 22,  memberDiscountPercent: 15, dietaryTags: ['vegan'],     description: 'Rye whiskey, truffle-infused bitters, smoked orange.' }),
  makeMenuItem({ slug: 'bev-4',     name: 'Velvet Rose Mocktail',           course: 'beverage', price: 12,  memberDiscountPercent: 20, dietaryTags: ['vegan', 'halal'], description: 'Rose water, hibiscus, elderflower, sparkling water.' }),
  makeMenuItem({ slug: 'bev-5',     name: 'Citrus Noir Mocktail',           course: 'beverage', price: 11,  memberDiscountPercent: 20, dietaryTags: ['vegan', 'halal'], description: 'Activated charcoal lemonade, mint, blackberry foam.' }),
  makeMenuItem({ slug: 'bev-6',     name: 'Château Pétrus 2016',            course: 'beverage', price: 85,  memberDiscountPercent: 0,  dietaryTags: [],            description: 'Pomerol grand cru, 750 ml bottle.' }),
  makeMenuItem({ slug: 'bev-7',     name: 'Dom Pérignon 2013',              course: 'beverage', price: 180, memberDiscountPercent: 0,  dietaryTags: ['vegan'],     description: 'Prestige cuvée champagne, 750 ml bottle.' }),
  makeMenuItem({ slug: 'bev-8',     name: 'Mineral Still Water',            course: 'beverage', price: 6,   memberDiscountPercent: 0,  dietaryTags: ['vegan', 'halal', 'gluten-free'], description: 'Fiji still water, 750 ml.' }),
];

// ── Staff seed ────────────────────────────────────────────────────────────────
const STAFF_SEED = [
  { id: uuidv4(), fullName: 'James Whitfield',   role: 'manager',   email: 'j.whitfield@noirngold.com',  phone: '+1-555-0101', isActive: true,  createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: uuidv4(), fullName: 'Sophie Marceau',    role: 'host',      email: 's.marceau@noirngold.com',    phone: '+1-555-0102', isActive: true,  createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: uuidv4(), fullName: 'Alessandro Russo',  role: 'chef',      email: 'a.russo@noirngold.com',      phone: '+1-555-0103', isActive: true,  createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: uuidv4(), fullName: 'Priya Nair',        role: 'chef',      email: 'p.nair@noirngold.com',       phone: '+1-555-0104', isActive: true,  createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: uuidv4(), fullName: 'Marcus DuBois',     role: 'sommelier', email: 'm.dubois@noirngold.com',     phone: '+1-555-0105', isActive: true,  createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: uuidv4(), fullName: 'Lena Hartmann',     role: 'server',    email: 'l.hartmann@noirngold.com',   phone: '+1-555-0106', isActive: true,  createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: uuidv4(), fullName: 'Chloe Bennett',     role: 'server',    email: 'c.bennett@noirngold.com',    phone: '+1-555-0107', isActive: true,  createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: uuidv4(), fullName: 'Rafael Montoya',    role: 'server',    email: 'r.montoya@noirngold.com',    phone: '+1-555-0108', isActive: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
];

// ── Promotions seed ───────────────────────────────────────────────────────────
function todayPlus(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}
function todayMinus(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().split('T')[0];
}

const PROMOTIONS_SEED = [
  {
    id: uuidv4(),
    title: 'Winter Noir Tasting Menu',
    description: 'Indulge in our exclusive 7-course tasting menu curated by Chef Alessandro. Available every Friday and Saturday evening through winter.',
    discountPercent: 15,
    startDate: todayMinus(10),
    endDate: todayPlus(60),
    isArchived: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: uuidv4(),
    title: 'Member Cocktail Hour',
    description: 'Registered members enjoy 20% off all cocktails and mocktails between 5pm and 7pm, Sunday through Thursday.',
    discountPercent: 20,
    startDate: todayMinus(5),
    endDate: todayPlus(90),
    isArchived: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: uuidv4(),
    title: 'Truffle Season Special',
    description: 'Celebrate black truffle season with an elevated prix-fixe menu featuring our signature truffle dishes.',
    discountPercent: 0,
    startDate: todayPlus(5),
    endDate: todayPlus(45),
    isArchived: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: uuidv4(),
    title: 'Summer Terrace Launch',
    description: 'Skyline Terrace opening special — complimentary welcome cocktail for all bookings.',
    discountPercent: 0,
    startDate: todayMinus(120),
    endDate: todayMinus(60),
    isArchived: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

// ─────────────────────────────────────────────────────────────────────────────

class InMemoryStoreService {
  constructor() {
    this._initStore();
  }

  _initStore() {
    const seedDemoUsers = process.env.NODE_ENV !== 'production' && process.env.SEED_DEMO_USERS === 'true';
    const configuredEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const configuredPassword = process.env.ADMIN_PASSWORD;
    if (Boolean(configuredEmail) !== Boolean(configuredPassword)) {
      throw new Error('Set both ADMIN_EMAIL and ADMIN_PASSWORD to seed an administrator.');
    }

    this.users = [];
    if (configuredEmail || seedDemoUsers) {
      this.users.push(makeUser({
        fullName: 'Noir Admin',
        email: configuredEmail || 'admin@noirandgold.com',
        passwordHash: bcrypt.hashSync(configuredPassword || 'admin123!', 12),
        role: 'admin',
      }));
    }
    const demoMemberEmail = 'saim@noirandgold.com';
    if (seedDemoUsers && configuredEmail !== demoMemberEmail) {
      this.users.push(makeUser({
        fullName: 'Muhammad Saim',
        email: demoMemberEmail,
        passwordHash: bcrypt.hashSync('member123!', 10),
        role: 'member',
        dietaryPreference: 'halal',
        seatingPreference: 'window',
      }));
    }

    this.tables       = structuredClone(TABLES_SEED);
    this.menuItems    = structuredClone(MENU_SEED);
    this.reservations = [];
    this.orders       = [];
    this.reviews      = [];
    this.eventRequests= [];
    this.staff        = structuredClone(STAFF_SEED);
    this.promotions   = structuredClone(PROMOTIONS_SEED);
  }

  // ── User helpers ────────────────────────────────────────────────────────────

  findUserByEmail(email) {
    return this.users.find(
      (u) => u.email.toLowerCase() === email.toLowerCase() && u.isActive,
    ) || null;
  }

  findUserById(id) {
    return this.users.find((u) => u.id === id && u.isActive) || null;
  }

  createUser(data) {
    const email = data.email.toLowerCase();
    if (this.users.some((user) => user.email.toLowerCase() === email)) {
      throw new ConflictException('An account with this email already exists.');
    }

    const now = new Date().toISOString();
    const user = {
      id: uuidv4(),
      fullName: data.fullName,
      email,
      passwordHash: data.passwordHash,
      role: data.role || 'member',
      dietaryPreference: data.dietaryPreference || null,
      seatingPreference: data.seatingPreference || null,
      favourites: [],
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    this.users.push(user);
    return { ...user };
  }

  updateUser(id, updates) {
    const idx = this.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    this.users[idx] = { ...this.users[idx], ...updates, updatedAt: new Date().toISOString() };
    return { ...this.users[idx] };
  }

  deleteUser(id) {
    const idx = this.users.findIndex((u) => u.id === id);
    if (idx === -1) return false;

    const clearedDetails = { userId: null, guestName: null, guestEmail: null, dietaryPreference: null };
    for (const reservation of this.reservations) {
      if (reservation.userId === id) {
        Object.assign(reservation, clearedDetails, { specialRequests: '' });
      }
    }
    for (const order of this.orders) {
      if (order.userId === id) {
        Object.assign(order, clearedDetails);
      }
    }
    for (const event of this.eventRequests) {
      if (event.userId === id) {
        Object.assign(event, { userId: null, contactName: null, contactEmail: null, specialRequests: '' });
      }
    }
    for (const review of this.reviews) {
      if (review.authorId === id) {
        Object.assign(review, { authorId: null, guestName: null, guestEmail: null });
      }
    }

    this.users.splice(idx, 1);
    return true;
  }

  hasConfirmedEventAt(venue, date, time, excludedEventId) {
    return this.eventRequests.some((event) =>
      event.venue === venue && event.date === date && event.time === time &&
      event.status === EVENT_STATUS.CONFIRMED && event.id !== excludedEventId,
    );
  }

  // ── Menu helpers ────────────────────────────────────────────────────────────

  findMenuItemById(id) {
    return this.menuItems.find((m) => m.id === id && !m.isDeleted) || null;
  }

  // ── Review helpers ──────────────────────────────────────────────────────────

  createReview(data) {
    const now = new Date().toISOString();
    const review = {
      id: uuidv4(),
      bookingRef: data.bookingRef,
      authorId: data.authorId || null,          // null for walk-in guest
      guestName: data.guestName || null,
      guestEmail: data.guestEmail || null,
      rating: data.rating,                       // 1–5
      title: data.title || '',
      body: data.body || '',
      isApproved: false,                         // admin approves
      isDeleted: false,
      createdAt: now,
      updatedAt: now,
    };
    this.reviews.push(review);
    return { ...review };
  }

  findApprovedReviews() {
    return this.reviews
      .filter((review) => review.isApproved && !review.isDeleted)
      .map(({ id, guestName, rating, title, body, isApproved, createdAt, updatedAt }) => ({
        id, guestName, rating, title, body, isApproved, createdAt, updatedAt,
      }));
  }

  findReviewById(id) {
    return this.reviews.find((r) => r.id === id && !r.isDeleted) || null;
  }

  updateReview(id, updates) {
    const idx = this.reviews.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    this.reviews[idx] = { ...this.reviews[idx], ...updates, updatedAt: new Date().toISOString() };
    return { ...this.reviews[idx] };
  }
}

Injectable()(InMemoryStoreService);

module.exports = { InMemoryStoreService };
