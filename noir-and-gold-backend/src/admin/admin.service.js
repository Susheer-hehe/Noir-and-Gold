'use strict';
const {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
  ForbiddenException,
} = require('@nestjs/common');
const { randomUUID } = require('node:crypto');
const { PostgresService } = require('../database/postgres.service');
const { one, list, save, member, record } = require('../database/records');
const { VALID_STATUS_TRANSITIONS } = require('../common/constants');
const { EventsService } = require('../events/events.service');
const { PromotionsService } = require('../promotions/promotions.service');
const { TablesService } = require('../tables/tables.service');
const { ReservationsService, mapReservation } = require('../reservations/reservations.service');
const { orders } = require('../database/history');

const bcrypt = require('bcrypt');
const { isEmail, isISO8601 } = require('class-validator');
const { STAFF_ROLES } = require('../common/constants');
const { MailService } = require('../mail/mail.service');
class AdminService {
  constructor(db, events, promos, mail, tables, reservations) {
    this.tables = tables;
    this.reservations = reservations;
    this.mail = mail;
    this.events = events;
    this.promos = promos;
    this.db = db;
  }

  getAllTables({ date, time } = {}) {
    return this.tables.listTables(date, time, true);
  }
  addTable(data) {
    return save(this.db, 'restaurant_tables', { ...data, id: 'table-' + data.number });
  }
  updateTable(id, data) {
    return save(this.db, 'restaurant_tables', data, id);
  }
  async deleteTable(id) {
    try {
      await one(this.db, 'DELETE FROM restaurant_tables WHERE id=$1 RETURNING id', [id]);
    } catch (e) {
      if (e.code === '23503') throw new ConflictException('This table has reservation history.');
      throw e;
    }
    return { message: `Table ${id} removed.` };
  }
  getAllMenuItems() {
    return list(this.db, 'SELECT * FROM menu_items ORDER BY created_at');
  }
  async createMenuItem(data, image) {
    const slug = data.slug?.trim() ?? data.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!slug) throw new BadRequestException('Slug required.');
    return this.db.transaction(async (db) => {
      const exists = await list(db, 'SELECT id FROM menu_items WHERE id=$1', ['menu-' + slug]);
      const item = await save(db, 'menu_items', {
        ...data, slug, dietaryTags: data.dietaryTags ?? data.tags,
        id: 'menu-' + (exists.length ? randomUUID() : slug),
      });
      return image ? this.saveImage(db, 'menu', item.id, image) : item;
    });
  }
  updateMenuItem(id, data) {
    if (data.slug !== undefined && !data.slug?.trim()) throw new BadRequestException('Slug required.');
    return save(this.db, 'menu_items', { ...data, slug: data.slug?.trim() }, id);
  }
  softDeleteMenuItem(id) {
    return this.updateMenuItem(id, { isDeleted: true, isAvailable: false });
  }
  async getAllReservations({ date, zone, status, guestName, sortBy = 'createdAt', order = 'asc' } = {}) {
    const fields = new Map([
      ['createdAt', 'created_at'],
      ['date', 'reservation_date'],
      ['time', 'reservation_time'],
      ['zone', 'zone'],
      ['status', 'status'],
      ['guestName', 'lower(guest_name)'],
    ]);
    const column = fields.get(sortBy);
    if (
      !column ||
      typeof order !== 'string' ||
      !['asc', 'desc'].includes(order.toLowerCase()) ||
      [date, zone, status, guestName].some((v) => v !== undefined && typeof v !== 'string')
    )
      throw new BadRequestException('Invalid reservation filter or sort.');
    const direction = order.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
    const result = await this.db.query(
      `SELECT * FROM reservations WHERE ($1::text IS NULL OR reservation_date::text=$1)
       AND ($2::text IS NULL OR zone=$2) AND ($3::text IS NULL OR status=$3)
       AND ($4::text IS NULL OR strpos(lower(guest_name),lower($4))>0)
       ORDER BY ${column} ${direction},reservation_time ${direction},id`,
      [date, zone, status, guestName?.trim()],
    );
    return result.rows.map(mapReservation);
  }

  createReservation(data) {
    return this.reservations.create(data, null);
  }

  updateReservation(ref, data, user) {
    return this.reservations.update(ref, data, user);
  }

  uploadImage(kind, id, file) {
    return this.db.transaction(db => this.saveImage(db, kind, id, file));
  }
  async saveImage(db, kind, id, file) {
    const bytes = file?.buffer;
    if (!bytes || bytes.length < 16) throw new BadRequestException('Image required.');
    const png =
      bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
      bytes.toString('ascii', 12, 16) === 'IHDR' &&
      bytes.subarray(-8).toString('hex') === '49454e44ae426082';
    const jpeg =
      bytes.subarray(0, 3).toString('hex') === 'ffd8ff' && bytes.readUInt16BE(bytes.length - 2) === 0xffd9;
    const webp =
      bytes.toString('ascii', 0, 4) === 'RIFF' &&
      bytes.readUInt32LE(4) === bytes.length - 8 &&
      ['WEBPVP8 ', 'WEBPVP8L', 'WEBPVP8X'].includes(bytes.toString('ascii', 8, 16));
    const mime = png ? 'image/png' : jpeg ? 'image/jpeg' : webp ? 'image/webp' : null;
    if (!mime || mime !== file.mimetype) throw new BadRequestException('Upload a PNG, JPEG or WebP image.');
    const menu = kind === 'menu';
    const column = menu ? 'menu_id' : 'promotion_id';
    const imageId = randomUUID();
    const url = '/api/images/' + imageId;
    const item = menu
        ? await save(db, 'menu_items', { imageUrl: url }, id)
        : await save(db, 'promotions', { bannerImageUrl: url }, id);
      await db.query(
        `INSERT INTO catalog_images(id,${column},mime_type,content) VALUES($1,$2,$3,$4)
        ON CONFLICT (${column}) DO UPDATE SET id=excluded.id,mime_type=excluded.mime_type,content=excluded.content`,
        [imageId, id, mime, bytes],
      );
      return item;
  }

  async listImages() {
    const images = await list(this.db, `SELECT i.id, '/api/images/' || i.id::text AS url
      FROM catalog_images i
      LEFT JOIN menu_items m ON i.menu_id=m.id
      LEFT JOIN promotions p ON i.promotion_id=p.id
      WHERE (NOT m.is_deleted AND m.image_url='/api/images/' || i.id::text)
         OR (NOT p.is_archived AND p.banner_image_url='/api/images/' || i.id::text)
      ORDER BY i.id`);
    return { images, count: images.length, message: images.length
      ? 'Use an image ID to fetch the file.'
      : 'No catalog images yet. Upload a menu image or promotion banner first.' };
  }

  getImage(id) {
    return one(
      this.db,
      `SELECT i.mime_type,i.content FROM catalog_images i
      LEFT JOIN menu_items m ON i.menu_id=m.id
      LEFT JOIN promotions p ON i.promotion_id=p.id
      WHERE i.id=$1 AND ((NOT m.is_deleted AND m.image_url='/api/images/' || i.id::text)
        OR (NOT p.is_archived AND p.banner_image_url='/api/images/' || i.id::text))`,
      [id],
    );
  }
  async updateReservationStatus(ref, status) {
    const result = await this.db.transaction(async (db) => {
      const current = await one(db, 'SELECT status FROM reservations WHERE booking_ref=$1 FOR UPDATE', [ref]);
      if (!VALID_STATUS_TRANSITIONS[current.status].includes(status))
        throw new BadRequestException('Invalid status transition.');
      return mapReservation(
        (
          await db.query(
            'UPDATE reservations SET status=$2,updated_at=now() WHERE booking_ref=$1 RETURNING *',
            [ref, status],
          )
        ).rows[0],
      );
    });
    if (status === 'cancelled') this.mail.sendReservationCancellation(result);
    if (status === 'completed' && result.guestEmail && !result.guestEmail.endsWith('.invalid')) {
      void this.mail.sendReviewInvite(result);
    }
    return result;
  }
  getAllOrders(filters) {
    return orders(this.db, filters);
  }
  updateOrderStatus(id, status) {
    return this.db.transaction(async (db) => {
      await one(db, 'UPDATE orders SET status=$2,updated_at=now() WHERE id=$1 RETURNING id', [id, status]);
      return (await orders(db, { id }))[0];
    });
  }
  getAllStaff() {
    return list(this.db, 'SELECT * FROM staff ORDER BY full_name');
  }
  createStaff(data) {
    return this.writeStaff(undefined, data);
  }
  updateStaff(id, data) {
    return this.writeStaff(id, data);
  }
  async writeStaff(id, data) {
    const { zones, shifts, password, email, role, fullName, isActive } = data;
    if ((!id || role !== undefined) && !Object.values(STAFF_ROLES).includes(role))
      throw new BadRequestException('Invalid staff role.');
    if ((!id || fullName !== undefined) && (typeof fullName !== 'string' || !fullName.trim()))
      throw new BadRequestException('Name required.');
    if (email !== undefined && !isEmail(email)) throw new BadRequestException('Invalid email.');
    if (isActive !== undefined && typeof isActive !== 'boolean')
      throw new BadRequestException('Invalid status.');
    if (
      zones !== undefined &&
      (!Array.isArray(zones) || zones.some((z) => typeof z !== 'string' || !z.trim()))
    )
      throw new BadRequestException('Provide an array of zone names.');
    if (
      shifts !== undefined &&
      (!Array.isArray(shifts) ||
        shifts.some(
          (s) =>
            !isISO8601(s?.start, { strict: true }) ||
            !isISO8601(s?.end, { strict: true }) ||
            !(Date.parse(s.start) < Date.parse(s.end)),
        ))
    )
      throw new BadRequestException('Each shift requires a valid start and end.');
    if (
      password !== undefined &&
      (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72)
    )
      throw new BadRequestException('Password must contain at least 8 characters and at most 72 bytes.');
    const hash = password === undefined ? null : await bcrypt.hash(password, 12);
    try {
      return await this.db.transaction(async (db) => {
        const staff = await save(
          db,
          'staff',
          { ...data, id: id || randomUUID(), email: email?.toLowerCase() },
          id,
        );
        if (staff.userId || hash) {
          if (!staff.email) throw new BadRequestException('Email required for staff login.');
          const values = [
            staff.userId || randomUUID(),
            staff.fullName,
            staff.email,
            staff.role,
            staff.isActive,
            hash,
          ];
          if (staff.userId) {
            await db.query(
              `UPDATE users SET full_name=$2,email=$3,role=$4,is_active=$5,
              password_hash=coalesce($6,password_hash), updated_at=now() WHERE id=$1`,
              values,
            );
          } else {
            await db.query(
              'INSERT INTO users(id,full_name,email,role,is_active,password_hash) VALUES ($1,$2,$3,$4,$5,$6)',
              values,
            );
            await db.query('UPDATE staff SET user_id=$1 WHERE id=$2', [values[0], staff.id]);
            staff.userId = values[0];
          }
        }
        return staff;
      });
    } catch (error) {
      if (error.code === '23505') throw new ConflictException('Email already in use.');
      throw error;
    }
  }
  async deleteStaff(id) {
    await this.updateStaff(id, { isActive: false });
    return { message: 'Staff member deactivated.' };
  }
  getAllPromotions() {
    return this.promos.findAll();
  }
  createPromotion(data) {
    return this.promos.create(data);
  }
  updatePromotion(id, data) {
    return this.promos.update(id, data);
  }
  archivePromotion(id) {
    return this.promos.archive(id);
  }
  deletePromotion(id) {
    return this.promos.delete(id);
  }
  getAllReviews(approved) {
    if (approved !== undefined && !['true','false'].includes(approved))
      throw new BadRequestException('approved must be true or false.');
    return list(this.db, 'SELECT * FROM reviews WHERE NOT is_deleted AND ($1::boolean IS NULL OR is_approved=$1) ORDER BY created_at DESC',
      [approved ?? null]);
  }
  approveReview(id, adminId) {
    return this.updateReview(id, { isApproved: true }, adminId);
  }
  updateReview(id, data, adminId) {
    if (data.isApproved === undefined && data.isDeleted === undefined)
      throw new BadRequestException('Moderation action required.');
    return this.db.transaction(async (db) => {
      const result = await save(db, 'reviews', data, id);
      const action = data.isDeleted ? 'removed' : data.isApproved ? 'approved' : 'unpublished';
      await db.query('INSERT INTO review_moderation(review_id,admin_id,action) VALUES ($1,$2,$3)', [
        id,
        adminId ?? 'system',
        action,
      ]);
      return action === 'approved' ? { ...result, message: 'Review approved' } : result;
    });
  }
  async removeReview(id, adminId) {
    await this.updateReview(id, { isDeleted: true, isApproved: false }, adminId);
    return { message: 'Review removed.' };
  }
  getAllEvents(filters) {
    return this.events.findAll({ role: 'admin' }, filters, true);
  }
  updateEventStatus(id, status) {
    return this.events.updateStatus(id, status);
  }
  async getDashboardSummary() {
    return one(
      this.db,
      `SELECT json_build_object(
      'users',(SELECT count(*) FROM users),'tables',(SELECT count(*) FROM restaurant_tables),
      'menuItems',(SELECT count(*) FROM menu_items WHERE NOT is_deleted),'reservations',(SELECT count(*) FROM reservations),
      'orders',(SELECT count(*) FROM orders),'staff',(SELECT count(*) FROM staff),'promotions',(SELECT count(*) FROM promotions),
      'reviews',(SELECT count(*) FROM reviews WHERE NOT is_deleted),'events',(SELECT count(*) FROM event_requests WHERE NOT is_deleted)
      ) AS totals,json_build_object(
      'reservations',(SELECT count(*) FROM reservations WHERE reservation_date=(now() AT TIME ZONE 'Asia/Karachi')::date),
      'orders',(SELECT count(*) FROM orders WHERE (created_at AT TIME ZONE 'Asia/Karachi')::date=(now() AT TIME ZONE 'Asia/Karachi')::date),
      'pendingEvents',(SELECT count(*) FROM event_requests WHERE status='pending' AND NOT is_deleted),
      'pendingReviews',(SELECT count(*) FROM reviews WHERE NOT is_approved AND NOT is_deleted)) AS today`,
    );
  }
}
Injectable()(AdminService);
Reflect.defineMetadata(
  'design:paramtypes',
  [PostgresService, EventsService, PromotionsService, MailService, TablesService, ReservationsService],
  AdminService,
);
module.exports = { AdminService };
