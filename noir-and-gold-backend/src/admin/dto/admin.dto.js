'use strict';

/**
 * Admin DTOs — bodies for /api/admin/* endpoints
 */

const {
  IsString,
  IsOptional,
  IsNotEmpty,
  IsBoolean,
  IsNumber,
  IsInt,
  IsIn,
  IsEmail,
  Min,
  Max,
  MaxLength,
  ValidateIf,
} = require('class-validator');

const { RESERVATION_STATUS, STAFF_ROLES, MENU_COURSES, DIETARY_TAGS } = require('../../common/constants');

// ── Menu ──────────────────────────────────────────────────────────────────────

class CreateMenuItemDto {}

const { Transform } = require('class-transformer');
const { IsArray } = require('class-validator');
for (const field of ['price', 'memberDiscountPercent']) {
  Transform(({ value }) => typeof value === 'string' && value.trim() ? Number(value) : value)(CreateMenuItemDto.prototype, field);
}
Transform(({ value }) => value === 'true' ? true : value === 'false' ? false : value)(CreateMenuItemDto.prototype, 'isAvailable');
for (const field of ['tags', 'dietaryTags']) {
  IsOptional()(CreateMenuItemDto.prototype, field);
  Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    if (value.startsWith('[')) {
      try { return JSON.parse(value); } catch { return value; }
    }
    return value.split(',').map(tag => tag.trim()).filter(Boolean);
  })(CreateMenuItemDto.prototype, field);
  IsArray()(CreateMenuItemDto.prototype, field);
  IsString({ each: true })(CreateMenuItemDto.prototype, field);
}

IsString()(CreateMenuItemDto.prototype, 'name');
IsNotEmpty()(CreateMenuItemDto.prototype, 'name');

IsOptional()(CreateMenuItemDto.prototype, 'slug');
IsString()(CreateMenuItemDto.prototype, 'slug');
IsNotEmpty()(CreateMenuItemDto.prototype, 'slug');

IsOptional()(CreateMenuItemDto.prototype, 'imageUrl');
IsString()(CreateMenuItemDto.prototype, 'imageUrl');

IsOptional()(CreateMenuItemDto.prototype, 'description');
IsString()(CreateMenuItemDto.prototype, 'description');

IsIn(Object.values(MENU_COURSES))(CreateMenuItemDto.prototype, 'course');
IsNotEmpty()(CreateMenuItemDto.prototype, 'course');

IsNumber()(CreateMenuItemDto.prototype, 'price');
Min(0)(CreateMenuItemDto.prototype, 'price');

IsOptional()(CreateMenuItemDto.prototype, 'memberDiscountPercent');
IsNumber()(CreateMenuItemDto.prototype, 'memberDiscountPercent');
Min(0)(CreateMenuItemDto.prototype, 'memberDiscountPercent');
Max(100)(CreateMenuItemDto.prototype, 'memberDiscountPercent');


IsOptional()(CreateMenuItemDto.prototype, 'isAvailable');
IsBoolean()(CreateMenuItemDto.prototype, 'isAvailable');

// ── Tables ────────────────────────────────────────────────────────────────────

class UpdateTableDto {}

IsOptional()(UpdateTableDto.prototype, 'capacity');
IsInt()(UpdateTableDto.prototype, 'capacity');
Min(1)(UpdateTableDto.prototype, 'capacity');

IsOptional()(UpdateTableDto.prototype, 'minimumSpend');
IsNumber()(UpdateTableDto.prototype, 'minimumSpend');
Min(0)(UpdateTableDto.prototype, 'minimumSpend');

IsOptional()(UpdateTableDto.prototype, 'isUnderMaintenance');
IsBoolean()(UpdateTableDto.prototype, 'isUnderMaintenance');

IsOptional()(UpdateTableDto.prototype, 'isAvailable');
IsBoolean()(UpdateTableDto.prototype, 'isAvailable');

// ── Staff ─────────────────────────────────────────────────────────────────────

class CreateStaffDto {}

IsString()(CreateStaffDto.prototype, 'fullName');
IsNotEmpty()(CreateStaffDto.prototype, 'fullName');

IsIn(Object.values(STAFF_ROLES))(CreateStaffDto.prototype, 'role');
IsNotEmpty()(CreateStaffDto.prototype, 'role');

IsOptional()(CreateStaffDto.prototype, 'email');
IsEmail()(CreateStaffDto.prototype, 'email');

IsOptional()(CreateStaffDto.prototype, 'phone');
IsString()(CreateStaffDto.prototype, 'phone');

IsOptional()(CreateStaffDto.prototype, 'isActive');
IsBoolean()(CreateStaffDto.prototype, 'isActive');

// ── Review approval ───────────────────────────────────────────────────────────

class UpdateReviewDto {}

const whenProvided = ValidateIf((_, value) => value !== undefined);
whenProvided(UpdateReviewDto.prototype, 'isApproved');
IsBoolean()(UpdateReviewDto.prototype, 'isApproved');

whenProvided(UpdateReviewDto.prototype, 'isDeleted');
IsBoolean()(UpdateReviewDto.prototype, 'isDeleted');

// ── Reservation status ────────────────────────────────────────────────────────

class UpdateReservationStatusDto {}

IsIn(Object.values(RESERVATION_STATUS))(UpdateReservationStatusDto.prototype, 'status');
IsNotEmpty()(UpdateReservationStatusDto.prototype, 'status');

// ── Order status ──────────────────────────────────────────────────────────────

class UpdateOrderStatusDto {}

IsIn(['confirmed', 'preparing', 'served', 'completed', 'cancelled'])(UpdateOrderStatusDto.prototype, 'status');
IsNotEmpty()(UpdateOrderStatusDto.prototype, 'status');

module.exports = {
  CreateMenuItemDto,
  UpdateTableDto,
  CreateStaffDto,
  UpdateReviewDto,
  UpdateReservationStatusDto,
  UpdateOrderStatusDto,
};
