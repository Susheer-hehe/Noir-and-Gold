'use strict';
const { Injectable, BadRequestException, ForbiddenException } = require('@nestjs/common');
const { randomUUID } = require('node:crypto');
const { PrismaService } = require('../database/prisma.service');
const { one, list, member, record } = require('../database/records');

class ReviewsService {
  constructor(db) {
    this.db = db;
  }

  async submit(dto, user) {
    const booking = await one(this.db.reservations.findUnique({ where: { booking_ref: dto.bookingRef } }));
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
    const OR = [];
    if (user?.userId) OR.push({ author_id: user.userId });
    if (ref) OR.push({ author_id: null, guest_email: { not: null }, booking_ref: ref });
    return one(
      this.db.reviews
        .updateManyAndReturn({
          where: {
            id,
            is_deleted: false,
            OR,
            created_at: remove ? undefined : { gt: new Date(Date.now() - 7 * 86400000) },
          },
          data: { ...(remove ? {} : body), is_deleted: remove, is_approved: false, updated_at: new Date() },
          select: { id: true, title: true, body: true, rating: true, is_deleted: true },
        })
        .then((rows) => rows[0]),
    );
  }
  async createReview(dto, requestUser) {
    return this.db.$transaction(async (db) => {
      await one(db.reservations.findUnique({ where: { booking_ref: dto.bookingRef } }));
      const user = await member(db, requestUser);
      if (!user && (!dto.guestName || !dto.guestEmail))
        throw new BadRequestException('Provide guestName and guestEmail.');
      const result = await db.reviews.createManyAndReturn({
        data: [
          {
            id: randomUUID(),
            booking_ref: dto.bookingRef,
            author_id: user?.id,
            guest_name: user?.fullName ?? dto.guestName,
            guest_email: user?.email ?? dto.guestEmail,
            rating: dto.rating,
            title: dto.title || '',
            body: dto.body || '',
          },
        ],
        skipDuplicates: true,
      });
      if (!result.length) throw new BadRequestException('This booking has already been reviewed.');
      return {
        ...record(result[0]),
        message: 'Thank you for your review. It will be visible once approved by our team.',
      };
    });
  }
  getApprovedReviews() {
    return list(
      this.db.reviews.findMany({
        where: { is_approved: true, is_deleted: false },
        select: {
          id: true,
          guest_name: true,
          rating: true,
          title: true,
          body: true,
          is_approved: true,
          created_at: true,
          updated_at: true,
        },
        orderBy: { created_at: 'desc' },
      }),
    );
  }
}
Injectable()(ReviewsService);
Reflect.defineMetadata('design:paramtypes', [PrismaService], ReviewsService);
module.exports = { ReviewsService };
