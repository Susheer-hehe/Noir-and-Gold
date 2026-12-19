'use strict';
/**
 * ReviewsController
 *
 * POST /api/reviews — OptionalJwtAuthGuard (member or guest with bookingRef)
 * GET  /api/reviews — public
 */
const {
  Controller,
  Patch,
  Delete,
  Param,
  Headers,
  ParseUUIDPipe,
  Get,
  Post,
  Body,
  UseGuards,
} = require('@nestjs/common');
const { ReviewsService } = require('./reviews.service');
const { CreateReviewDto } = require('./dto/create-review.dto');
const { OptionalJwtAuthGuard } = require('../common/guards/optional-jwt-auth.guard');
const { CurrentUser } = require('../common/decorators/current-user.decorator');

class ReviewsController {
  constructor(reviewsService) {
    this.reviewsService = reviewsService;
  }

  createReview(createDto, user) {
    return this.reviewsService.submit(createDto, user);
  }

  edit(id, user, ref, body) {
    return this.reviewsService.change(id, user, ref, body);
  }

  remove(id, user, ref) {
    return this.reviewsService.change(id, user, ref, {}, true);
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
  Reflect.defineMetadata(
    'design:paramtypes',
    [CreateReviewDto, Object],
    ReviewsController.prototype,
    'createReview',
  );
}

const proto = ReviewsController.prototype;
for (const [method, verb] of [
  ['edit', Patch],
  ['remove', Delete],
]) {
  const descriptor = Object.getOwnPropertyDescriptor(proto, method);
  verb(':id')(proto, method, descriptor);
  UseGuards(OptionalJwtAuthGuard)(proto, method, descriptor);
  Param('id', new ParseUUIDPipe())(proto, method, 0);
  CurrentUser()(proto, method, 1);
  Headers('x-booking-ref')(proto, method, 2);
}
Body()(proto, 'edit', 3);

// GET /api/reviews
{
  const desc = Object.getOwnPropertyDescriptor(ReviewsController.prototype, 'getApprovedReviews');
  Get()(ReviewsController.prototype, 'getApprovedReviews', desc);
}

module.exports = { ReviewsController };
