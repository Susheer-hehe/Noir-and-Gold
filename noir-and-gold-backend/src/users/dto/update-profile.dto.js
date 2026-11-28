'use strict';
/**
 * Update Profile DTO (JavaScript + class-validator)
 */
const { IsOptional, IsString, MinLength, MaxLength } = require('class-validator');

class UpdateProfileDto {}

IsOptional()(UpdateProfileDto.prototype, 'fullName');
IsString()(UpdateProfileDto.prototype, 'fullName');
MinLength(2)(UpdateProfileDto.prototype, 'fullName');
MaxLength(100)(UpdateProfileDto.prototype, 'fullName');

IsOptional()(UpdateProfileDto.prototype, 'dietaryPreference');
IsString()(UpdateProfileDto.prototype, 'dietaryPreference');
MaxLength(200)(UpdateProfileDto.prototype, 'dietaryPreference');

IsOptional()(UpdateProfileDto.prototype, 'seatingPreference');
IsString()(UpdateProfileDto.prototype, 'seatingPreference');
MaxLength(100)(UpdateProfileDto.prototype, 'seatingPreference');

module.exports = { UpdateProfileDto };
