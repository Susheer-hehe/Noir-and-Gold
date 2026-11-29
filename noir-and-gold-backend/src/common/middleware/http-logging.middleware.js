'use strict';

const { Logger } = require('@nestjs/common');

const logger = new Logger('HTTP');

function logHttpRequest(request, response, next) {
  const startedAt = performance.now();

  // Read the final status and matched route after guards, pipes, and filters run.
  response.once('finish', () => {
    const route = request.route?.path ?? '[unmatched route]';
    const elapsedMs = Math.round(performance.now() - startedAt);
    logger.log(`${request.method} ${route} ${response.statusCode} — ${elapsedMs}ms`);
  });
  next();
}

module.exports = { logHttpRequest };
