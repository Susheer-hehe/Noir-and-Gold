'use strict';
/**
 * ReviewsService
 *
 * POST /api/reviews   — anyone with a valid bookingRef (guest or member)
 * GET  /api/reviews   — public, returns only isApproved: true reviews
 *
 * bookingRef validation: looks up InMemoryStoreService.reservations
 * so Member 2's reservation data is used automatically.
 */
const { Injectable, NotFoundException, BadRequestException } = require('@nestjs/common');
const { InMemoryStoreService } = require('../store/in-memory-store.service');

class ReviewsService {
  constructor(store) {
    this.store = store;
  }

  /**
   * Validate that the bookingRef exists and hasn't already been reviewed.
   */
  _validateBookingRef(bookingRef) {
    const reservation = this.store.reservations.find((r) => r.bookingRef === bookingRef);
    if (!reservation) {
      throw new NotFoundException(
        `Booking reference '${bookingRef}' not found. Only guests with a valid booking may leave a review.`,
      );
    }

    // One review per booking
    const existing = this.store.reviews.find(
      (rv) => rv.bookingRef === bookingRef && !rv.isDeleted,
    );
    if (existing) {
      throw new BadRequestException('A review for this booking reference has already been submitted.');
    }

    return reservation;
  }

  createReview(createDto, requestUser) {
    const reservation = this._validateBookingRef(createDto.bookingRef);

    const isAuthenticated = !!requestUser;

    // If authenticated member — pull name/email from their user record
    let authorId   = null;
    let guestName  = createDto.guestName  || null;
    let guestEmail = createDto.guestEmail || null;

    if (isAuthenticated) {
      const user = this.store.findUserById(requestUser.userId);
      if (user) {
        authorId   = user.id;
        guestName  = user.fullName;
        guestEmail = user.email;
      }
    } else {
      // Guest must supply name and email
      if (!guestName || !guestEmail) {
        throw new BadRequestException(
          'Walk-in guests must provide guestName and guestEmail to submit a review.',
        );
      }
    }

    const review = this.store.createReview({
      bookingRef: createDto.bookingRef,
      authorId,
      guestName,
      guestEmail,
      rating: createDto.rating,
      title:  createDto.title  || '',
      body:   createDto.body   || '',
    });

    return {
      ...review,
      message: 'Thank you for your review. It will be visible once approved by our team.',
    };
  }

  getApprovedReviews() {
    return this.store.findApprovedReviews();
  }
}

Injectable()(ReviewsService);
Reflect.defineMetadata('design:paramtypes', [InMemoryStoreService], ReviewsService);

module.exports = { ReviewsService };
