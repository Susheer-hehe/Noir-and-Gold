'use strict';
/**
 * Review DTOs
 */
const {
  IsString,
  IsOptional,
  IsEmail,
  IsInt,
  Min,
  Max,
  MaxLength,
} = require('class-validator');

class CreateReviewDto {}

IsString()(CreateReviewDto.prototype, 'bookingRef');

IsInt()(CreateReviewDto.prototype, 'rating');
Min(1)(CreateReviewDto.prototype, 'rating');
Max(5)(CreateReviewDto.prototype, 'rating');

IsOptional()(CreateReviewDto.prototype, 'title');
IsString()(CreateReviewDto.prototype, 'title');
MaxLength(120)(CreateReviewDto.prototype, 'title');

IsOptional()(CreateReviewDto.prototype, 'body');
IsString()(CreateReviewDto.prototype, 'body');
MaxLength(2000)(CreateReviewDto.prototype, 'body');

// Required only for walk-in guests (validated in service)
IsOptional()(CreateReviewDto.prototype, 'guestName');
IsString()(CreateReviewDto.prototype, 'guestName');
MaxLength(100)(CreateReviewDto.prototype, 'guestName');

IsOptional()(CreateReviewDto.prototype, 'guestEmail');
IsEmail()(CreateReviewDto.prototype, 'guestEmail');

module.exports = { CreateReviewDto };
