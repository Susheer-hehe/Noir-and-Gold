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

IsString()(CreateMenuItemDto.prototype, 'name');
IsNotEmpty()(CreateMenuItemDto.prototype, 'name');

IsString()(CreateMenuItemDto.prototype, 'slug');
IsNotEmpty()(CreateMenuItemDto.prototype, 'slug');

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

IsOptional()(CreateMenuItemDto.prototype, 'dietaryTags');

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
