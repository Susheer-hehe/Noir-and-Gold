'use strict';
/**
 * Logging Interceptor
 * Logs: METHOD /path → statusCode (Xms)
 * Does NOT log Authorization headers or any credential values.
 */
const { Injectable, Logger } = require('@nestjs/common');
const { tap } = require('rxjs/operators');

class LoggingInterceptor {
  constructor() {
    this.logger = new Logger('HTTP');
  }

  intercept(context, next) {
    const req  = context.switchToHttp().getRequest();
    const { method, url } = req;
    const start = Date.now();

    return next.handle().pipe(
      tap(() => {
        const res   = context.switchToHttp().getResponse();
        const ms    = Date.now() - start;
        this.logger.log(`${method} ${url} ${res.statusCode} — ${ms}ms`);
      }),
    );
  }
}

Injectable()(LoggingInterceptor);

module.exports = { LoggingInterceptor };
