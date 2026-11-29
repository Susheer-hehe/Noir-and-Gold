'use strict';
/**
 * NOIR & GOLD API — Application Entry Point
 *
 * Phase 1: NestJS server starts WITHOUT a MongoDB connection.
 * Database integration will be added in Phase 2.
 */
require('reflect-metadata');

const { NestFactory }    = require('@nestjs/core');
const { ValidationPipe } = require('@nestjs/common');
const helmet             = require('helmet');

const { AppModule }            = require('./app.module');
const { HttpExceptionFilter }  = require('./common/filters/http-exception.filter');
const { logHttpRequest }        = require('./common/middleware/http-logging.middleware');
const { TransformInterceptor } = require('./common/interceptors/transform.interceptor');

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: ['log', 'error', 'warn'],
  });

  app.use(logHttpRequest);

  // ── Security headers (helmet v7 exports the middleware directly) ──────────
  app.use(helmet());

  // ── CORS ──────────────────────────────────────────────────────────────────
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  const isProd = process.env.NODE_ENV === 'production';
  app.enableCors({
    origin:      isProd ? [frontendUrl, 'http://localhost:3000'] : true,
    methods:     ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: true,
  });

  // ── Global API Prefix ─────────────────────────────────────────────────────
  app.setGlobalPrefix('api');

  // ── Global Validation Pipe ────────────────────────────────────────────────
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist:            true,
      forbidNonWhitelisted: true,
      transform:            true,
      transformOptions:     { enableImplicitConversion: true },
    }),
  );

  // ── Global Exception Filter ───────────────────────────────────────────────
  app.useGlobalFilters(new HttpExceptionFilter());

  // ── Global Interceptors ───────────────────────────────────────────────────
  app.useGlobalInterceptors(new TransformInterceptor());

  // ── Listen ────────────────────────────────────────────────────────────────
  const port = parseInt(process.env.PORT, 10) || 3000;
  await app.listen(port);

  console.log(`\n🖤  NOIR & GOLD API is running on http://localhost:${port}/api`);
  console.log(`🏥  Health check → http://localhost:${port}/api/health\n`);
}

bootstrap().catch((err) => {
  console.error('Fatal: failed to start NOIR & GOLD API', err);
  process.exit(1);
});
