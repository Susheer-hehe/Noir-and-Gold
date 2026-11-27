'use strict';
/**
 * Transform Interceptor
 * Wraps every successful response in:
 *   { success: true, data: <payload>, timestamp: "..." }
 */
const { Injectable } = require('@nestjs/common');
const { map } = require('rxjs/operators');

class TransformInterceptor {
  intercept(context, next) {
    return next.handle().pipe(
      map((data) => ({
        success: true,
        data,
        timestamp: new Date().toISOString(),
      })),
    );
  }
}

Injectable()(TransformInterceptor);

module.exports = { TransformInterceptor };
