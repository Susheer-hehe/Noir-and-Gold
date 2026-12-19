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

class ReviewsService {
  constructor(db) {
    this.db = db;
  }

  async submit(dto, user) {
    const booking = await one(
      this.db,
      'SELECT status,user_id,guest_email FROM reservations WHERE booking_ref=$1',
      [dto.bookingRef],
    );
    if (
      booking.status !== 'completed' ||
      (booking.userId
        ? user?.userId !== booking.userId
        : !booking.guestEmail || dto.guestEmail?.toLowerCase() !== booking.guestEmail.toLowerCase())
    )
      throw new ForbiddenException('A completed booking belonging to the reviewer is required.');
    return this.createReview(dto, user);
  }

  async change(id, user, ref, body, remove = false) {
    if (
      !remove &&
      (!body ||
        typeof body !== 'object' ||
        Array.isArray(body) ||
        !Object.keys(body).length ||
        Object.keys(body).some((k) => !['rating', 'title', 'body'].includes(k)) ||
        ('rating' in body && (!Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5)) ||
        ('title' in body && (typeof body.title !== 'string' || body.title.length > 120)) ||
        ('body' in body && (typeof body.body !== 'string' || body.body.length > 2000)))
    )
      throw new BadRequestException('Invalid review changes.');
    return one(
      this.db,
      `UPDATE reviews SET is_deleted=$4,is_approved=false,updated_at=now(),
      rating=coalesce($5,rating),title=coalesce($6,title),body=coalesce($7,body)
      WHERE id=$1 AND NOT is_deleted AND (author_id=$2 OR (author_id IS NULL AND guest_email IS NOT NULL AND booking_ref=$3))
      AND ($4 OR created_at > now()-interval '7 days') RETURNING id,title,body,rating,is_deleted`,
      [id, user?.userId, ref, remove, body.rating, body.title, body.body],
    );
  }

  async createReview(dto, requestUser) {
    return this.db.transaction(async (db) => {
      await one(db, 'SELECT id FROM reservations WHERE booking_ref=$1', [dto.bookingRef]);
      const user = await member(db, requestUser);
      if (!user && (!dto.guestName || !dto.guestEmail))
        throw new BadRequestException('Provide guestName and guestEmail.');
      const result = await db.query(
        `INSERT INTO reviews(id,booking_ref,author_id,guest_name,guest_email,rating,title,body)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING RETURNING *`,
        [
          randomUUID(),
          dto.bookingRef,
          user?.id,
          user?.fullName ?? dto.guestName,
          user?.email ?? dto.guestEmail,
          dto.rating,
          dto.title || '',
          dto.body || '',
        ],
      );
      if (!result.rows.length) throw new BadRequestException('This booking has already been reviewed.');
      return {
        ...record(result.rows[0]),
        message: 'Thank you for your review. It will be visible once approved by our team.',
      };
    });
  }
  getApprovedReviews() {
    return list(
      this.db,
      `SELECT id,guest_name,rating,title,body,is_approved,created_at,updated_at
      FROM reviews WHERE is_approved AND NOT is_deleted ORDER BY created_at DESC`,
    );
  }
}
Injectable()(ReviewsService);
Reflect.defineMetadata('design:paramtypes', [PostgresService], ReviewsService);
module.exports = { ReviewsService };
