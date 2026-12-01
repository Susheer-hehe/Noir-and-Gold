'use strict';

/**
 * CreatePromotionDto — body for POST /api/admin/promotions
 */

const {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsDateString,
  IsBoolean,
  IsNumber,
  Min,
  Max,
  MaxLength,
} = require('class-validator');

class CreatePromotionDto {
  // title, description, discountPercent, startDate, endDate, isArchived
}

IsString()(CreatePromotionDto.prototype, 'title');
IsNotEmpty()(CreatePromotionDto.prototype, 'title');
MaxLength(120)(CreatePromotionDto.prototype, 'title');

IsOptional()(CreatePromotionDto.prototype, 'description');
IsString()(CreatePromotionDto.prototype, 'description');
MaxLength(500)(CreatePromotionDto.prototype, 'description');

IsOptional()(CreatePromotionDto.prototype, 'discountPercent');
IsNumber()(CreatePromotionDto.prototype, 'discountPercent');
Min(0)(CreatePromotionDto.prototype, 'discountPercent');
Max(100)(CreatePromotionDto.prototype, 'discountPercent');

IsDateString()(CreatePromotionDto.prototype, 'startDate');
IsNotEmpty()(CreatePromotionDto.prototype, 'startDate');

IsDateString()(CreatePromotionDto.prototype, 'endDate');
IsNotEmpty()(CreatePromotionDto.prototype, 'endDate');

IsOptional()(CreatePromotionDto.prototype, 'isArchived');
IsBoolean()(CreatePromotionDto.prototype, 'isArchived');

module.exports = { CreatePromotionDto };
