'use strict';
/**
 * Register DTO (JavaScript + class-validator)
 */
const { IsEmail, IsString, MinLength, MaxLength, IsOptional } = require('class-validator');

class RegisterDto {}

IsString()(RegisterDto.prototype, 'fullName');
MinLength(2)(RegisterDto.prototype, 'fullName');
MaxLength(100)(RegisterDto.prototype, 'fullName');

IsEmail()(RegisterDto.prototype, 'email');

IsString()(RegisterDto.prototype, 'password');
MinLength(8, { message: 'Password must be at least 8 characters long.' })(RegisterDto.prototype, 'password');
MaxLength(128)(RegisterDto.prototype, 'password');

IsOptional()(RegisterDto.prototype, 'dietaryPreference');
IsString()(RegisterDto.prototype, 'dietaryPreference');

IsOptional()(RegisterDto.prototype, 'seatingPreference');
IsString()(RegisterDto.prototype, 'seatingPreference');

module.exports = { RegisterDto };
