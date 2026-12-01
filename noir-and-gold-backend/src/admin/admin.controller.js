'use strict';

/**
 * AdminController — Protected admin dashboard CRUD (Member 3)
 *
 * All routes require: JwtAuthGuard + RolesGuard('admin')
 *
 * GET    /api/admin/dashboard
 * ── Tables ──
 * GET    /api/admin/tables
 * POST   /api/admin/tables
 * PATCH  /api/admin/tables/:id
 * DELETE /api/admin/tables/:id
 * ── Menu ──
 * GET    /api/admin/menu
 * POST   /api/admin/menu
 * PATCH  /api/admin/menu/:id
 * DELETE /api/admin/menu/:id
 * ── Reservations ──
 * GET    /api/admin/reservations?date=&zone=&status=
 * PATCH  /api/admin/reservations/:bookingRef/status
 * ── Orders ──
 * GET    /api/admin/orders?date=&status=
 * PATCH  /api/admin/orders/:id/status
 * ── Staff ──
 * GET    /api/admin/staff
 * POST   /api/admin/staff
 * PATCH  /api/admin/staff/:id
 * DELETE /api/admin/staff/:id
 * ── Promotions ──
 * GET    /api/admin/promotions
 * POST   /api/admin/promotions
 * PATCH  /api/admin/promotions/:id
 * PATCH  /api/admin/promotions/:id/archive
 * DELETE /api/admin/promotions/:id
 * ── Reviews ──
 * GET    /api/admin/reviews
 * PATCH  /api/admin/reviews/:id
 * DELETE /api/admin/reviews/:id
 * ── Events ──
 * GET    /api/admin/events?status=&venue=
 * PATCH  /api/admin/events/:id/status
 */

const {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} = require('@nestjs/common');

const { JwtAuthGuard } = require('../common/guards/jwt-auth.guard');
const { RolesGuard } = require('../common/guards/roles.guard');
const { Roles } = require('../common/decorators/roles.decorator');
const { AdminService } = require('./admin.service');
const { CreateMenuItemDto, UpdateReviewDto } = require('./dto/admin.dto');

// ── Helpers to DRY up decorator application ──────────────────────────────────

function applyGuards(proto, method) {
  UseGuards(JwtAuthGuard, RolesGuard)(proto, method, Object.getOwnPropertyDescriptor(proto, method));
  Roles('admin')(proto, method, Object.getOwnPropertyDescriptor(proto, method));
}

// ─────────────────────────────────────────────────────────────────────────────

class AdminController {
  constructor(adminService) {
    this.adminService = adminService;
  }

  // Dashboard
  getDashboard() {
    return this.adminService.getDashboardSummary();
  }

  // ── Tables ──────────────────────────────────────────────────────────────────
  getTables() {
    return this.adminService.getAllTables();
  }
  addTable(body) {
    return this.adminService.addTable(body);
  }
  updateTable(id, body) {
    return this.adminService.updateTable(id, body);
  }
  deleteTable(id) {
    return this.adminService.deleteTable(id);
  }

  // ── Menu ─────────────────────────────────────────────────────────────────────
  getMenu() {
    return this.adminService.getAllMenuItems();
  }
  createMenuItem(body) {
    return this.adminService.createMenuItem(body);
  }
  updateMenuItem(id, body) {
    return this.adminService.updateMenuItem(id, body);
  }
  deleteMenuItem(id) {
    return this.adminService.softDeleteMenuItem(id);
  }

  // ── Reservations ─────────────────────────────────────────────────────────────
  getReservations(query) {
    return this.adminService.getAllReservations(query);
  }
  updateReservationStatus(bookingRef, body) {
    return this.adminService.updateReservationStatus(bookingRef, body.status);
  }

  // ── Orders ───────────────────────────────────────────────────────────────────
  getOrders(query) {
    return this.adminService.getAllOrders(query);
  }
  updateOrderStatus(id, body) {
    return this.adminService.updateOrderStatus(id, body.status);
  }

  // ── Staff ────────────────────────────────────────────────────────────────────
  getStaff() {
    return this.adminService.getAllStaff();
  }
  createStaff(body) {
    return this.adminService.createStaff(body);
  }
  updateStaff(id, body) {
    return this.adminService.updateStaff(id, body);
  }
  deleteStaff(id) {
    return this.adminService.deleteStaff(id);
  }

  // ── Promotions ───────────────────────────────────────────────────────────────
  getPromotions() {
    return this.adminService.getAllPromotions();
  }
  createPromotion(body) {
    return this.adminService.createPromotion(body);
  }
  updatePromotion(id, body) {
    return this.adminService.updatePromotion(id, body);
  }
  archivePromotion(id) {
    return this.adminService.archivePromotion(id);
  }
  deletePromotion(id) {
    return this.adminService.deletePromotion(id);
  }

  // ── Reviews ──────────────────────────────────────────────────────────────────
  getReviews() {
    return this.adminService.getAllReviews();
  }
  updateReview(id, body) {
    return this.adminService.updateReview(id, body);
  }
  removeReview(id) {
    return this.adminService.removeReview(id);
  }

  // ── Events ───────────────────────────────────────────────────────────────────
  getEvents(query) {
    return this.adminService.getAllEvents(query);
  }
  updateEventStatus(id, body) {
    return this.adminService.updateEventStatus(id, body?.status);
  }
}

// Apply class-level controller prefix
Controller('admin')(AdminController);
Reflect.defineMetadata('design:paramtypes', [AdminService], AdminController);

const p = AdminController.prototype;

// ── Dashboard ─────────────────────────────────────────────────────────────────
applyGuards(p, 'getDashboard');
Get('dashboard')(p, 'getDashboard', Object.getOwnPropertyDescriptor(p, 'getDashboard'));

// ── Tables ────────────────────────────────────────────────────────────────────
applyGuards(p, 'getTables');
Get('tables')(p, 'getTables', Object.getOwnPropertyDescriptor(p, 'getTables'));

applyGuards(p, 'addTable');
Post('tables')(p, 'addTable', Object.getOwnPropertyDescriptor(p, 'addTable'));
Body()(p, 'addTable', 0);

applyGuards(p, 'updateTable');
Patch('tables/:id')(p, 'updateTable', Object.getOwnPropertyDescriptor(p, 'updateTable'));
Param('id')(p, 'updateTable', 0);
Body()(p, 'updateTable', 1);

applyGuards(p, 'deleteTable');
Delete('tables/:id')(p, 'deleteTable', Object.getOwnPropertyDescriptor(p, 'deleteTable'));
Param('id')(p, 'deleteTable', 0);

// ── Menu ──────────────────────────────────────────────────────────────────────
applyGuards(p, 'getMenu');
Get('menu')(p, 'getMenu', Object.getOwnPropertyDescriptor(p, 'getMenu'));

applyGuards(p, 'createMenuItem');
Post('menu')(p, 'createMenuItem', Object.getOwnPropertyDescriptor(p, 'createMenuItem'));
Body()(p, 'createMenuItem', 0);
Reflect.defineMetadata('design:paramtypes', [CreateMenuItemDto], p, 'createMenuItem');

applyGuards(p, 'updateMenuItem');
Patch('menu/:id')(p, 'updateMenuItem', Object.getOwnPropertyDescriptor(p, 'updateMenuItem'));
Param('id')(p, 'updateMenuItem', 0);
Body()(p, 'updateMenuItem', 1);

applyGuards(p, 'deleteMenuItem');
Delete('menu/:id')(p, 'deleteMenuItem', Object.getOwnPropertyDescriptor(p, 'deleteMenuItem'));
Param('id')(p, 'deleteMenuItem', 0);

// ── Reservations ──────────────────────────────────────────────────────────────
applyGuards(p, 'getReservations');
Get('reservations')(p, 'getReservations', Object.getOwnPropertyDescriptor(p, 'getReservations'));
Query()(p, 'getReservations', 0);

applyGuards(p, 'updateReservationStatus');
Patch('reservations/:bookingRef/status')(p, 'updateReservationStatus', Object.getOwnPropertyDescriptor(p, 'updateReservationStatus'));
Param('bookingRef')(p, 'updateReservationStatus', 0);
Body()(p, 'updateReservationStatus', 1);

// ── Orders ────────────────────────────────────────────────────────────────────
applyGuards(p, 'getOrders');
Get('orders')(p, 'getOrders', Object.getOwnPropertyDescriptor(p, 'getOrders'));
Query()(p, 'getOrders', 0);

applyGuards(p, 'updateOrderStatus');
Patch('orders/:id/status')(p, 'updateOrderStatus', Object.getOwnPropertyDescriptor(p, 'updateOrderStatus'));
Param('id')(p, 'updateOrderStatus', 0);
Body()(p, 'updateOrderStatus', 1);

// ── Staff ─────────────────────────────────────────────────────────────────────
applyGuards(p, 'getStaff');
Get('staff')(p, 'getStaff', Object.getOwnPropertyDescriptor(p, 'getStaff'));

applyGuards(p, 'createStaff');
Post('staff')(p, 'createStaff', Object.getOwnPropertyDescriptor(p, 'createStaff'));
Body()(p, 'createStaff', 0);

applyGuards(p, 'updateStaff');
Patch('staff/:id')(p, 'updateStaff', Object.getOwnPropertyDescriptor(p, 'updateStaff'));
Param('id')(p, 'updateStaff', 0);
Body()(p, 'updateStaff', 1);

applyGuards(p, 'deleteStaff');
Delete('staff/:id')(p, 'deleteStaff', Object.getOwnPropertyDescriptor(p, 'deleteStaff'));
Param('id')(p, 'deleteStaff', 0);

// ── Promotions ────────────────────────────────────────────────────────────────
applyGuards(p, 'getPromotions');
Get('promotions')(p, 'getPromotions', Object.getOwnPropertyDescriptor(p, 'getPromotions'));

applyGuards(p, 'createPromotion');
Post('promotions')(p, 'createPromotion', Object.getOwnPropertyDescriptor(p, 'createPromotion'));
Body()(p, 'createPromotion', 0);

applyGuards(p, 'updatePromotion');
Patch('promotions/:id')(p, 'updatePromotion', Object.getOwnPropertyDescriptor(p, 'updatePromotion'));
Param('id')(p, 'updatePromotion', 0);
Body()(p, 'updatePromotion', 1);

applyGuards(p, 'archivePromotion');
Patch('promotions/:id/archive')(p, 'archivePromotion', Object.getOwnPropertyDescriptor(p, 'archivePromotion'));
Param('id')(p, 'archivePromotion', 0);

applyGuards(p, 'deletePromotion');
Delete('promotions/:id')(p, 'deletePromotion', Object.getOwnPropertyDescriptor(p, 'deletePromotion'));
Param('id')(p, 'deletePromotion', 0);

// ── Reviews ───────────────────────────────────────────────────────────────────
applyGuards(p, 'getReviews');
Get('reviews')(p, 'getReviews', Object.getOwnPropertyDescriptor(p, 'getReviews'));

applyGuards(p, 'updateReview');
Patch('reviews/:id')(p, 'updateReview', Object.getOwnPropertyDescriptor(p, 'updateReview'));
Param('id')(p, 'updateReview', 0);
Body()(p, 'updateReview', 1);
Reflect.defineMetadata('design:paramtypes', [String, UpdateReviewDto], p, 'updateReview');

applyGuards(p, 'removeReview');
Delete('reviews/:id')(p, 'removeReview', Object.getOwnPropertyDescriptor(p, 'removeReview'));
Param('id')(p, 'removeReview', 0);

// ── Events ────────────────────────────────────────────────────────────────────
applyGuards(p, 'getEvents');
Get('events')(p, 'getEvents', Object.getOwnPropertyDescriptor(p, 'getEvents'));
Query()(p, 'getEvents', 0);

applyGuards(p, 'updateEventStatus');
Patch('events/:id/status')(p, 'updateEventStatus', Object.getOwnPropertyDescriptor(p, 'updateEventStatus'));
Param('id')(p, 'updateEventStatus', 0);
Body()(p, 'updateEventStatus', 1);

module.exports = { AdminController };
