'use strict';
const { v4: uuidv4 } = require('uuid');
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
  makeMenuItem({ slug: 'bev-4',     name: 'Velvet Rose Mocktail',           course: 'beverage', price: 12,  memberDiscountPercent: 20, dietaryTags: ['vegan', 'halal'], description: 'Rose water, hibiscus, elderflower, sparkling water.' }),
  makeMenuItem({ slug: 'bev-5',     name: 'Citrus Noir Mocktail',           course: 'beverage', price: 11,  memberDiscountPercent: 20, dietaryTags: ['vegan', 'halal'], description: 'Activated charcoal lemonade, mint, blackberry foam.' }),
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
    title: 'Truffle Season Special',
    description: 'Celebrate black truffle season with an elevated prix-fixe menu featuring our signature truffle dishes.',
    discountPercent: 0,
    startDate: todayPlus(5),
    endDate: todayPlus(45),
    isArchived: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];
module.exports = {tables: TABLES_SEED, menuItems: MENU_SEED, staff: STAFF_SEED, promotions: PROMOTIONS_SEED};
