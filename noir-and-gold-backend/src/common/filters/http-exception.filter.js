'use strict';
/**
 * Global HTTP Exception Filter
 * Wraps all thrown HttpExceptions in a consistent error envelope.
 * Does NOT expose stack traces or internal details in production.
 */
const {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} = require('@nestjs/common');

class HttpExceptionFilter {
  catch(exception, host) {
    const ctx      = host.switchToHttp();
    const response = ctx.getResponse();
    const request  = ctx.getRequest();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const raw =
      exception instanceof HttpException ? exception.getResponse() : null;

    const message =
      typeof raw === 'string'
        ? raw
        : (raw && raw.message) || 'Internal server error';

    const isProduction = process.env.NODE_ENV === 'production';

    const body = {
      success: false,
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
      message,
      ...(Array.isArray(message) ? { errors: message } : {}),
    };

    // Only expose stack in development for 500 errors
    if (!isProduction && status === HttpStatus.INTERNAL_SERVER_ERROR && exception.stack) {
      body.stack = exception.stack;
    }

    response.status(status).json(body);
  }
}

Catch(HttpException)(HttpExceptionFilter);

module.exports = { HttpExceptionFilter };
