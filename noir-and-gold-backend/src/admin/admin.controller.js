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
  UseInterceptors,
  UploadedFile,
  Res,
  ParseUUIDPipe,
} = require('@nestjs/common');

const { FileInterceptor } = require('@nestjs/platform-express');
const { ManualReservationDto, UpdateReservationDto } = require('../reservations/dto/reservation.dto');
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
  getTables(query) {
    return this.adminService.getAllTables(query);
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
  createMenuItem(body, image) {
    return this.adminService.createMenuItem(body, image);
  }
  updateMenuItem(id, body) {
    return this.adminService.updateMenuItem(id, body);
  }
  deleteMenuItem(id) {
    return this.adminService.softDeleteMenuItem(id);
  }

  // ── Reservations ─────────────────────────────────────────────────────────────
  createReservation(body) {
    return this.adminService.createReservation(body);
  }
  updateReservation(ref, body, user) {
    return this.adminService.updateReservation(ref, body, user);
  }
  uploadMenuImage(id, file) {
    return this.adminService.uploadImage('menu', id, file);
  }
  uploadBanner(id, file) {
    return this.adminService.uploadImage('promotion', id, file);
  }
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
  getReviews(approved) {
    return this.adminService.getAllReviews(approved);
  }
  updateReview(id, body, user) {
    return this.adminService.updateReview(id, body, user.userId);
  }
  removeReview(id, user) {
    return this.adminService.removeReview(id, user.userId);
  }

  // ── Events ───────────────────────────────────────────────────────────────────
  getEvents(query) {
    return this.adminService.getAllEvents(query);
  }
  updateEventStatus(id, body) {
    return this.adminService.updateEventStatus(id, body?.status);
  }
  resendEventApproval(id) {
    return this.adminService.resendEventApproval(id);
  }
}

// Apply class-level controller prefix
Controller('admin')(AdminController);
Reflect.defineMetadata('design:paramtypes', [AdminService], AdminController);

const p = AdminController.prototype;
const { CurrentUser } = require('../common/decorators/current-user.decorator');
CurrentUser()(p, 'updateReview', 2);
CurrentUser()(p, 'removeReview', 1);

// ── Dashboard ─────────────────────────────────────────────────────────────────
applyGuards(p, 'getDashboard');
Get('dashboard')(p, 'getDashboard', Object.getOwnPropertyDescriptor(p, 'getDashboard'));

// ── Tables ────────────────────────────────────────────────────────────────────
Query()(p, 'getTables', 0);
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
UploadedFile()(p, 'createMenuItem', 1);
UseInterceptors(FileInterceptor('image', { limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 32 } }))(
  p, 'createMenuItem', Object.getOwnPropertyDescriptor(p, 'createMenuItem'),
);
Reflect.defineMetadata('design:paramtypes', [CreateMenuItemDto, Object], p, 'createMenuItem');

applyGuards(p, 'updateMenuItem');
Patch('menu/:id')(p, 'updateMenuItem', Object.getOwnPropertyDescriptor(p, 'updateMenuItem'));
Param('id')(p, 'updateMenuItem', 0);
Body()(p, 'updateMenuItem', 1);

applyGuards(p, 'deleteMenuItem');
Delete('menu/:id')(p, 'deleteMenuItem', Object.getOwnPropertyDescriptor(p, 'deleteMenuItem'));
Param('id')(p, 'deleteMenuItem', 0);

// ── Reservations ──────────────────────────────────────────────────────────────
applyGuards(p, 'createReservation');
Post('reservations')(p, 'createReservation', Object.getOwnPropertyDescriptor(p, 'createReservation'));
Body()(p, 'createReservation', 0);
Reflect.defineMetadata('design:paramtypes', [ManualReservationDto], p, 'createReservation');

applyGuards(p, 'updateReservation');
Patch('reservations/:bookingRef')(
  p,
  'updateReservation',
  Object.getOwnPropertyDescriptor(p, 'updateReservation'),
);
Param('bookingRef')(p, 'updateReservation', 0);
Body()(p, 'updateReservation', 1);
CurrentUser()(p, 'updateReservation', 2);
Reflect.defineMetadata('design:paramtypes', [String, UpdateReservationDto, Object], p, 'updateReservation');

for (const [method, path] of [
  ['uploadMenuImage', 'menu/:id/image'],
  ['uploadBanner', 'promotions/:id/banner'],
]) {
  const descriptor = Object.getOwnPropertyDescriptor(p, method);
  applyGuards(p, method);
  Post(path)(p, method, descriptor);
  UseInterceptors(FileInterceptor('image', { limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 } }))(
    p,
    method,
    descriptor,
  );
  Param('id')(p, method, 0);
  UploadedFile()(p, method, 1);
}

applyGuards(p, 'getReservations');
Get('reservations')(p, 'getReservations', Object.getOwnPropertyDescriptor(p, 'getReservations'));
Query()(p, 'getReservations', 0);

applyGuards(p, 'updateReservationStatus');
Patch('reservations/:bookingRef/status')(
  p,
  'updateReservationStatus',
  Object.getOwnPropertyDescriptor(p, 'updateReservationStatus'),
);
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
Patch('promotions/:id/archive')(
  p,
  'archivePromotion',
  Object.getOwnPropertyDescriptor(p, 'archivePromotion'),
);
Param('id')(p, 'archivePromotion', 0);

applyGuards(p, 'deletePromotion');
Delete('promotions/:id')(p, 'deletePromotion', Object.getOwnPropertyDescriptor(p, 'deletePromotion'));
Param('id')(p, 'deletePromotion', 0);

// ── Reviews ───────────────────────────────────────────────────────────────────
applyGuards(p, 'getReviews');
Query('approved')(p, 'getReviews', 0);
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
applyGuards(p, 'resendEventApproval');
Post('events/:id/resend-approval')(p, 'resendEventApproval', Object.getOwnPropertyDescriptor(p, 'resendEventApproval'));
Param('id')(p, 'resendEventApproval', 0);

class CatalogImagesController {
  constructor(adminService) {
    this.adminService = adminService;
  }
  list() {
    return this.adminService.listImages();
  }
  async image(id, response) {
    const image = await this.adminService.getImage(id);
    response.set('Cross-Origin-Resource-Policy', 'cross-origin');
    response.set('X-Content-Type-Options', 'nosniff');
    response.type(image.mimeType).send(image.content);
  }
}
Controller('images')(CatalogImagesController);
Reflect.defineMetadata('design:paramtypes', [AdminService], CatalogImagesController);
const images = CatalogImagesController.prototype;
Get()(images, 'list', Object.getOwnPropertyDescriptor(images, 'list'));
Get(':id')(images, 'image', Object.getOwnPropertyDescriptor(images, 'image'));
Param('id', new ParseUUIDPipe())(images, 'image', 0);
Res()(images, 'image', 1);
module.exports = { AdminController, CatalogImagesController };
