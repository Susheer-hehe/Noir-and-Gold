'use strict';
/**
 * Change Password DTO (JavaScript + class-validator)
 */
const { IsString, MinLength, MaxLength } = require('class-validator');

class ChangePasswordDto {}

IsString()(ChangePasswordDto.prototype, 'currentPassword');
MinLength(1)(ChangePasswordDto.prototype, 'currentPassword');

IsString()(ChangePasswordDto.prototype, 'newPassword');
MinLength(8, { message: 'New password must be at least 8 characters long.' })(ChangePasswordDto.prototype, 'newPassword');
MaxLength(128)(ChangePasswordDto.prototype, 'newPassword');

module.exports = { ChangePasswordDto };
