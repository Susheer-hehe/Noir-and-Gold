'use strict';
/**
 * Application Configuration Factory
 * All values come from environment variables — no secrets hardcoded here.
 */
module.exports = () => ({
  port: parseInt(process.env.PORT, 10) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  database: {
    url: process.env.DATABASE_URL || null,
    ssl: process.env.DATABASE_SSL === 'true',
  },
  stripe: {
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || null,
    secretKey: process.env.STRIPE_SECRET_KEY || null,
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || null,
  },
  sendgrid: {
    apiKey: process.env.SENDGRID_API_KEY || null,
    fromEmail: process.env.SENDGRID_FROM_EMAIL || null,
  },
  frontend: {
    url: process.env.FRONTEND_URL || 'http://localhost:5173',
  },
});
