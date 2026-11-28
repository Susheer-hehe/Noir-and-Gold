'use strict';
/**
 * UsersRepository — thin adapter over InMemoryStoreService.
 * All persistence lives in the shared store; this class keeps
 * the service layer decoupled from storage details.
 */
const { Injectable, NotFoundException } = require('@nestjs/common');
const { InMemoryStoreService } = require('../store/in-memory-store.service');

class UsersRepository {
  constructor(store) {
    this.store = store;
  }

  async create(userData) {
    return this.store.createUser(userData);
  }

  async findByEmail(email) {
    return this.store.findUserByEmail(email);
  }

  async findById(id) {
    return this.store.findUserById(id);
  }

  async findAll() {
    return this.store.users.filter((u) => u.isActive).map((u) => ({ ...u }));
  }

  async update(id, updates) {
    const updated = this.store.updateUser(id, updates);
    if (!updated) throw new NotFoundException('User not found.');
    return updated;
  }

  async delete(id) {
    return this.store.deleteUser(id);
  }
}

Injectable()(UsersRepository);
Reflect.defineMetadata('design:paramtypes', [InMemoryStoreService], UsersRepository);

module.exports = { UsersRepository };
