'use strict';

/**
 * AdminService — Full CRUD for admin dashboard (Member 3)
 *
 * Covers:
 *   • Tables: add, edit capacity, toggle maintenance
 *   • Menu: add/edit/soft-delete, toggle isAvailable, set memberDiscountPercent
 *   • Reservations: list all (filtered), update status
 *   • Orders: list all (filtered), update status
 *   • Staff: full CRUD (Server, Chef, Host, Manager, Sommelier)
 *   • Promotions: create/archive/delete
 *   • Reviews: approve/remove
 */

const { BadRequestException, ConflictException, Injectable, NotFoundException } = require('@nestjs/common');
const { v4: uuidv4 } = require('uuid');
const { VALID_STATUS_TRANSITIONS } = require('../common/constants');
const { EventsService } = require('../events/events.service');
const { InMemoryStoreService } = require('../store/in-memory-store.service');

class AdminService {
  constructor(store, eventsService) {
    this.store = store;
    this.eventsService = eventsService;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // TABLES
  // ══════════════════════════════════════════════════════════════════════════

  getAllTables() {
    return [...this.store.tables];
  }

  addTable(data) {
    const number = data.number;
    if (this.store.tables.some((t) => t.number === number)) {
      throw new ConflictException(`Table number ${number} already exists.`);
    }
    const table = {
      id: `table-${number}`,
      number,
      zone: data.zone,
      capacity: data.capacity,
      minimumSpend: data.minimumSpend ?? 0,
      coordinates: data.coordinates ?? { x: 0, y: 0, z: 0 },
      isAvailable: true,
      isUnderMaintenance: false,
    };
    this.store.tables.push(table);
    return table;
  }

  updateTable(id, updates) {
    const idx = this.store.tables.findIndex((t) => t.id === id);
    if (idx === -1) throw new NotFoundException(`Table ${id} not found.`);
    this.store.tables[idx] = { ...this.store.tables[idx], ...updates };
    return { ...this.store.tables[idx] };
  }

  deleteTable(id) {
    const idx = this.store.tables.findIndex((t) => t.id === id);
    if (idx === -1) throw new NotFoundException(`Table ${id} not found.`);
    this.store.tables.splice(idx, 1);
    return { message: `Table ${id} removed.` };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // MENU
  // ══════════════════════════════════════════════════════════════════════════

  getAllMenuItems() {
    // Admin sees everything including soft-deleted
    return [...this.store.menuItems];
  }

  createMenuItem(data) {
    const slug = data.slug.trim();
    if (!slug) throw new BadRequestException('Menu item slug cannot be blank.');
    if (this.store.menuItems.some((m) => m.slug === slug && !m.isDeleted)) {
      throw new ConflictException(`A menu item with slug '${slug}' already exists.`);
    }
    const slugId = `menu-${slug}`;
    const id = this.store.menuItems.some((m) => m.id === slugId) ? `menu-${uuidv4()}` : slugId;
    const now = new Date().toISOString();
    const item = {
      id,
      name: data.name.trim(),
      slug,
      description: (data.description || '').trim(),
      course: data.course,
      price: data.price,
      memberDiscountPercent: data.memberDiscountPercent ?? 0,
      dietaryTags: data.dietaryTags ?? [],
      isAvailable: data.isAvailable ?? true,
      isDeleted: false,
      createdAt: now,
      updatedAt: now,
    };
    this.store.menuItems.push(item);
    return item;
  }

  updateMenuItem(id, updates) {
    let idx = this.store.menuItems.findIndex((m) => m.id === id && !m.isDeleted);
    if (idx === -1) idx = this.store.menuItems.findIndex((m) => m.id === id);
    if (idx === -1) throw new NotFoundException(`Menu item ${id} not found.`);
    const item = {
      ...this.store.menuItems[idx],
      ...updates,
      id,
      updatedAt: new Date().toISOString(),
    };
    if (typeof item.slug !== 'string' || !item.slug.trim()) {
      throw new BadRequestException('Menu item slug cannot be blank.');
    }
    item.slug = item.slug.trim();
    if (!item.isDeleted && this.store.menuItems.some((m, index) => index !== idx && m.slug === item.slug && !m.isDeleted)) {
      throw new ConflictException(`A menu item with slug '${item.slug}' already exists.`);
    }
    this.store.menuItems[idx] = item;
    return { ...item };
  }

  softDeleteMenuItem(id) {
    return this.updateMenuItem(id, { isDeleted: true, isAvailable: false });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // RESERVATIONS
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * List all reservations with optional filters.
   * @param {object} filters - { date?, zone?, status? }
   */
  getAllReservations({ date, zone, status } = {}) {
    let list = [...this.store.reservations];
    if (date)   list = list.filter((r) => r.date === date);
    if (zone)   list = list.filter((r) => r.zone === zone);
    if (status) list = list.filter((r) => r.status === status);
    return list;
  }

  updateReservationStatus(bookingRef, newStatus) {
    const idx = this.store.reservations.findIndex((r) => r.bookingRef === bookingRef);
    if (idx === -1) throw new NotFoundException(`Reservation ${bookingRef} not found.`);

    const current = this.store.reservations[idx].status;
    const allowed = VALID_STATUS_TRANSITIONS[current] ?? [];
    if (!allowed.includes(newStatus)) {
      throw new BadRequestException(
        `Cannot transition reservation from '${current}' to '${newStatus}'. Allowed: [${allowed.join(', ')}].`,
      );
    }

    this.store.reservations[idx] = {
      ...this.store.reservations[idx],
      status: newStatus,
      updatedAt: new Date().toISOString(),
    };
    return { ...this.store.reservations[idx] };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ORDERS
  // ══════════════════════════════════════════════════════════════════════════

  getAllOrders({ date, status } = {}) {
    let list = [...this.store.orders];
    if (date)   list = list.filter((o) => o.createdAt.startsWith(date));
    if (status) list = list.filter((o) => o.status === status);
    return list;
  }

  updateOrderStatus(orderId, newStatus) {
    const idx = this.store.orders.findIndex((o) => o.id === orderId);
    if (idx === -1) throw new NotFoundException(`Order ${orderId} not found.`);
    this.store.orders[idx] = {
      ...this.store.orders[idx],
      status: newStatus,
      updatedAt: new Date().toISOString(),
    };
    return { ...this.store.orders[idx] };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // STAFF
  // ══════════════════════════════════════════════════════════════════════════

  getAllStaff() {
    return [...this.store.staff];
  }

  createStaff(data) {
    const now = new Date().toISOString();
    const member = {
      id: uuidv4(),
      fullName: data.fullName.trim(),
      role: data.role,
      email: (data.email || '').toLowerCase().trim() || null,
      phone: (data.phone || '').trim() || null,
      isActive: data.isActive ?? true,
      createdAt: now,
      updatedAt: now,
    };
    this.store.staff.push(member);
    return member;
  }

  updateStaff(id, updates) {
    const idx = this.store.staff.findIndex((s) => s.id === id);
    if (idx === -1) throw new NotFoundException(`Staff member ${id} not found.`);
    this.store.staff[idx] = {
      ...this.store.staff[idx],
      ...updates,
      id,
      updatedAt: new Date().toISOString(),
    };
    return { ...this.store.staff[idx] };
  }

  deleteStaff(id) {
    const idx = this.store.staff.findIndex((s) => s.id === id);
    if (idx === -1) throw new NotFoundException(`Staff member ${id} not found.`);
    this.store.staff.splice(idx, 1);
    return { message: `Staff member ${id} removed.` };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // PROMOTIONS
  // ══════════════════════════════════════════════════════════════════════════

  getAllPromotions() {
    return [...this.store.promotions];
  }

  createPromotion(data) {
    const now = new Date().toISOString();
    const promo = {
      id: uuidv4(),
      title: data.title.trim(),
      description: (data.description || '').trim(),
      discountPercent: data.discountPercent ?? 0,
      startDate: data.startDate,
      endDate: data.endDate,
      isArchived: data.isArchived ?? false,
      createdAt: now,
      updatedAt: now,
    };
    this.store.promotions.push(promo);
    return promo;
  }

  updatePromotion(id, updates) {
    const idx = this.store.promotions.findIndex((p) => p.id === id);
    if (idx === -1) throw new NotFoundException(`Promotion ${id} not found.`);
    this.store.promotions[idx] = {
      ...this.store.promotions[idx],
      ...updates,
      id,
      updatedAt: new Date().toISOString(),
    };
    return { ...this.store.promotions[idx] };
  }

  archivePromotion(id) {
    return this.updatePromotion(id, { isArchived: true });
  }

  deletePromotion(id) {
    const idx = this.store.promotions.findIndex((p) => p.id === id);
    if (idx === -1) throw new NotFoundException(`Promotion ${id} not found.`);
    this.store.promotions.splice(idx, 1);
    return { message: `Promotion ${id} deleted.` };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // REVIEWS
  // ══════════════════════════════════════════════════════════════════════════

  getAllReviews() {
    return this.store.reviews.filter((r) => !r.isDeleted);
  }

  approveReview(id) {
    const review = this.store.findReviewById(id);
    if (!review) throw new NotFoundException(`Review ${id} not found.`);
    return this.store.updateReview(id, { isApproved: true });
  }

  updateReview(id, updates) {
    const review = this.store.findReviewById(id);
    if (!review) throw new NotFoundException(`Review ${id} not found.`);
    return this.store.updateReview(id, updates);
  }

  removeReview(id) {
    const review = this.store.findReviewById(id);
    if (!review) throw new NotFoundException(`Review ${id} not found.`);
    this.store.updateReview(id, { isDeleted: true, isApproved: false });
    return { message: `Review ${id} removed.` };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // EVENTS (admin view)
  // ══════════════════════════════════════════════════════════════════════════

  getAllEvents({ status, venue } = {}) {
    let list = [...this.store.eventRequests];
    if (status) list = list.filter((e) => e.status === status);
    if (venue)  list = list.filter((e) => e.venue === venue);
    return list;
  }

  updateEventStatus(id, newStatus) {
    return this.eventsService.updateStatus(id, newStatus);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // DASHBOARD SUMMARY
  // ══════════════════════════════════════════════════════════════════════════

  getDashboardSummary() {
    const today = new Date().toISOString().split('T')[0];
    return {
      totals: {
        users:        this.store.users.length,
        tables:       this.store.tables.length,
        menuItems:    this.store.menuItems.filter((m) => !m.isDeleted).length,
        reservations: this.store.reservations.length,
        orders:       this.store.orders.length,
        staff:        this.store.staff.length,
        promotions:   this.store.promotions.length,
        reviews:      this.store.reviews.filter((r) => !r.isDeleted).length,
        events:       this.store.eventRequests.length,
      },
      today: {
        reservations: this.store.reservations.filter((r) => r.date === today).length,
        orders:       this.store.orders.filter((o) => o.createdAt.startsWith(today)).length,
        pendingEvents: this.store.eventRequests.filter((e) => e.status === 'pending').length,
        pendingReviews: this.store.reviews.filter((r) => !r.isApproved && !r.isDeleted).length,
      },
    };
  }
}

Injectable()(AdminService);
Reflect.defineMetadata('design:paramtypes', [InMemoryStoreService, EventsService], AdminService);

module.exports = { AdminService };
