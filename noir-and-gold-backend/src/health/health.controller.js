'use strict';
/**
 * Health Controller
 * GET /api/health  — returns application status.
 * No authentication required.
 */
const { Controller, Get } = require('@nestjs/common');

class HealthController {
  getHealth() {
    return {
      status: 'ok',
      application: 'NOIR & GOLD API',
      version: '1.0.0',
    };
  }
}

Controller('health')(HealthController);

const descriptor = Object.getOwnPropertyDescriptor(HealthController.prototype, 'getHealth');
Get()(HealthController.prototype, 'getHealth', descriptor);

module.exports = { HealthController };
