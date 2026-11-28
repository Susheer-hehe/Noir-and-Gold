'use strict';
/**
 * Users Service
 * Handles user profile retrieval, updates, account deletion, and booking history.
 * Independent of the underlying persistence layer (uses UsersRepository).
 */
const { Injectable, NotFoundException } = require('@nestjs/common');
const { UsersRepository } = require('./users.repository');

class UsersService {
  constructor(usersRepository) {
    this.usersRepository = usersRepository;
  }

  /**
   * Strip sensitive fields before returning a user object.
   */
  toPublicUser(user) {
    if (!user) return null;
    const { passwordHash, ...publicUser } = user;
    return publicUser;
  }

  async findByEmail(email) {
    return this.usersRepository.findByEmail(email);
  }

  async findById(id) {
    const user = await this.usersRepository.findById(id);
    if (!user) {
      throw new NotFoundException('User not found.');
    }
    return user;
  }

  async create(userData) {
    const created = await this.usersRepository.create(userData);
    return this.toPublicUser(created);
  }

  async getProfile(userId) {
    const user = await this.findById(userId);
    return this.toPublicUser(user);
  }

  async updateProfile(userId, updateDto) {
    await this.findById(userId);
    const allowedUpdates = {};
    if (updateDto.fullName !== undefined) allowedUpdates.fullName = updateDto.fullName;
    if (updateDto.dietaryPreference !== undefined) {
      allowedUpdates.dietaryPreference = updateDto.dietaryPreference;
    }
    if (updateDto.seatingPreference !== undefined) {
      allowedUpdates.seatingPreference = updateDto.seatingPreference;
    }

    const updated = await this.usersRepository.update(userId, allowedUpdates);
    return this.toPublicUser(updated);
  }

  async updatePasswordHash(userId, newPasswordHash) {
    await this.findById(userId);
    await this.usersRepository.update(userId, { passwordHash: newPasswordHash });
  }

  async deleteAccount(userId) {
    await this.findById(userId);
    await this.usersRepository.delete(userId);
    return { message: 'Account and personal data have been permanently deleted.' };
  }

  async getBookingHistory(userId) {
    await this.findById(userId);
    // Reservations module will be wired in Phase 3
    return [];
  }

  async findAllForAdmin() {
    const users = await this.usersRepository.findAll();
    return users.map((u) => this.toPublicUser(u));
  }
}

Injectable()(UsersService);
Reflect.defineMetadata('design:paramtypes', [UsersRepository], UsersService);

module.exports = { UsersService };
