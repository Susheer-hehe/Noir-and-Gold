'use strict';

const { Type } = require('class-transformer');
const {
  ArrayNotEmpty,
  IsArray,
  IsEmail,
  IsInt,
  IsObject,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} = require('class-validator');

class OrderItemDto {}

Matches(/\S/, { message: 'menuItemId must be a non-empty string.' })(OrderItemDto.prototype, 'menuItemId');
IsInt()(OrderItemDto.prototype, 'quantity');
Min(1)(OrderItemDto.prototype, 'quantity');

class CreateOrderDto {}

IsArray()(CreateOrderDto.prototype, 'items');
ArrayNotEmpty()(CreateOrderDto.prototype, 'items');
IsObject({ each: true })(CreateOrderDto.prototype, 'items');
ValidateNested({ each: true })(CreateOrderDto.prototype, 'items');
Type(() => OrderItemDto)(CreateOrderDto.prototype, 'items');

const whenProvided = ValidateIf((_, value) => value !== undefined);
whenProvided(CreateOrderDto.prototype, 'guestName');
Matches(/\S/, { message: 'guestName must be a non-empty string.' })(CreateOrderDto.prototype, 'guestName');
MaxLength(100)(CreateOrderDto.prototype, 'guestName');

whenProvided(CreateOrderDto.prototype, 'guestEmail');
IsEmail()(CreateOrderDto.prototype, 'guestEmail');

module.exports = { CreateOrderDto };
