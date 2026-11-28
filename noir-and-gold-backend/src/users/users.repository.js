'use strict';
/**
 * In-Memory User Repository (Phase 2)
 *
 * Temporary development/testing store.
 * Isolated behind repository methods so it can be replaced by a
 * Mongoose-backed repository in Phase 4 without touching services or controllers.
 */
const { Injectable } = require('@nestjs/common');
const { v4: uuidv4 } = require('uuid');

class UsersRepository {
  constructor() {
    this.users = new Map();
  }

  async create(userData) {
    const now = new Date().toISOString();
    const user = {
      id: uuidv4(),
      fullName: userData.fullName,
      email: userData.email.toLowerCase(),
      passwordHash: userData.passwordHash,
      role: userData.role || 'guest',
      dietaryPreference: userData.dietaryPreference || null,
      seatingPreference: userData.seatingPreference || null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(user.id, user);
    return { ...user };
  }

  async findByEmail(email) {
    const normalized = email.toLowerCase();
    for (const user of this.users.values()) {
      if (user.email === normalized && user.isActive) {
        return { ...user };
      }
    }
    return null;
  }

  async findById(id) {
    const user = this.users.get(id);
    if (!user || !user.isActive) return null;
    return { ...user };
  }

  async findAll() {
    return Array.from(this.users.values())
      .filter((u) => u.isActive)
      .map((u) => ({ ...u }));
  }

  async update(id, updates) {
    const existing = this.users.get(id);
    if (!existing || !existing.isActive) return null;

    const updated = {
      ...existing,
      ...updates,
      id: existing.id,
      updatedAt: new Date().toISOString(),
    };
    this.users.set(id, updated);
    return { ...updated };
  }

  async delete(id) {
    const existing = this.users.get(id);
    if (!existing) return false;
    this.users.delete(id);
    return true;
  }
}

Injectable()(UsersRepository);

module.exports = { UsersRepository };
