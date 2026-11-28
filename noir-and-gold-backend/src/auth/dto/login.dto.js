'use strict';
/**
 * Login DTO (JavaScript + class-validator)
 */
const { IsEmail, IsString, MinLength } = require('class-validator');

class LoginDto {}

IsEmail()(LoginDto.prototype, 'email');

IsString()(LoginDto.prototype, 'password');
MinLength(1)(LoginDto.prototype, 'password');

module.exports = { LoginDto };
