'use strict';
/**
 * Health Controller
 * GET /api/health  — returns application status.
 * No authentication required.
 */
const { Controller, Get } = require('@nestjs/common');
const startedAt = Date.now() - Math.floor(process.uptime() * 1000);

class HealthController {
  getHealth() {
    return {
      status: 'ok',
      application: 'NOIR & GOLD API',
      version: '1.0.0',
      startedAt,
    };
  }
}

Controller('health')(HealthController);

const descriptor = Object.getOwnPropertyDescriptor(HealthController.prototype, 'getHealth');
Get()(HealthController.prototype, 'getHealth', descriptor);

module.exports = { HealthController };
