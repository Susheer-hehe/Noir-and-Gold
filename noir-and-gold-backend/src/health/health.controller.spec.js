'use strict';
/**
 * Health Controller Unit Test — Phase 1
 */
const { HealthController } = require('../src/health/health.controller');

describe('HealthController', () => {
  let controller;

  beforeEach(() => {
    controller = new HealthController();
  });

  it('should return status ok', () => {
    const result = controller.getHealth();
    expect(result.status).toBe('ok');
  });

  it('should return the correct application name', () => {
    const result = controller.getHealth();
    expect(result.application).toBe('NOIR & GOLD API');
  });

  it('should return version 1.0.0', () => {
    const result = controller.getHealth();
    expect(result.version).toBe('1.0.0');
  });
});
