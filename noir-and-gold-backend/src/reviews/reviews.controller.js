'use strict';
/**
 * ReviewsController
 *
 * POST /api/reviews — OptionalJwtAuthGuard (member or guest with bookingRef)
 * GET  /api/reviews — public
 */
const {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
} = require('@nestjs/common');
const { ReviewsService }         = require('./reviews.service');
const { CreateReviewDto }        = require('./dto/create-review.dto');
const { OptionalJwtAuthGuard }   = require('../common/guards/optional-jwt-auth.guard');
const { CurrentUser }            = require('../common/decorators/current-user.decorator');

class ReviewsController {
  constructor(reviewsService) {
    this.reviewsService = reviewsService;
  }

  createReview(createDto, user) {
    return this.reviewsService.createReview(createDto, user);
  }

  getApprovedReviews() {
    return this.reviewsService.getApprovedReviews();
  }
}

Controller('reviews')(ReviewsController);
Reflect.defineMetadata('design:paramtypes', [ReviewsService], ReviewsController);

// POST /api/reviews
{
  const desc = Object.getOwnPropertyDescriptor(ReviewsController.prototype, 'createReview');
  Post()(ReviewsController.prototype, 'createReview', desc);
  UseGuards(OptionalJwtAuthGuard)(ReviewsController.prototype, 'createReview', desc);
  Body()(ReviewsController.prototype, 'createReview', 0);
  CurrentUser()(ReviewsController.prototype, 'createReview', 1);
  Reflect.defineMetadata('design:paramtypes', [CreateReviewDto, Object], ReviewsController.prototype, 'createReview');
}

// GET /api/reviews
{
  const desc = Object.getOwnPropertyDescriptor(ReviewsController.prototype, 'getApprovedReviews');
  Get()(ReviewsController.prototype, 'getApprovedReviews', desc);
}

module.exports = { ReviewsController };
