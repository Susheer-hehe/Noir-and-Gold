/**
 * JwtAuthGuard — protects routes requiring a valid JWT.
 * Extends PassportAuthGuard('jwt') and provides a custom error message.
 */

const { Injectable, UnauthorizedException } = require('@nestjs/common');
const { AuthGuard } = require('@nestjs/passport');

class JwtAuthGuard extends AuthGuard('jwt') {
  handleRequest(err, user, info) {
    if (err || !user) {
      throw err || new UnauthorizedException('Authentication token is missing or invalid.');
    }
    return user;
  }
}

module.exports = {
  JwtAuthGuard: (() => {
    Injectable()(JwtAuthGuard);
    return JwtAuthGuard;
  })(),
};
