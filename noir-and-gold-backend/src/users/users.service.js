'use strict';
/**
 * UsersService — member profile management.
 *
 * Covers Member 1 scope:
 *   • getProfile / updateProfile / deleteAccount
 *   • getBookingHistory  (reads from InMemoryStoreService.reservations)
 *   • findAllForAdmin
 *   • updatePasswordHash
 */
const { BadRequestException, Injectable, NotFoundException } = require('@nestjs/common');
const { UsersRepository } = require('./users.repository');
const { InMemoryStoreService } = require('../store/in-memory-store.service');

class UsersService {
  constructor(usersRepository, store) {
    this.usersRepository = usersRepository;
    this.store = store;
  }

  /** Strip sensitive fields before returning a user object. */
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
    if (!user) throw new NotFoundException('User not found.');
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
    if (!updateDto || typeof updateDto !== 'object' || Array.isArray(updateDto) || Object.keys(updateDto).length === 0) {
      throw new BadRequestException('Provide at least one profile field to update in a JSON object.');
    }
    await this.findById(userId);
    const allowedUpdates = {};
    if (updateDto.fullName !== undefined)         allowedUpdates.fullName         = updateDto.fullName;
    if (updateDto.dietaryPreference !== undefined) allowedUpdates.dietaryPreference = updateDto.dietaryPreference;
    if (updateDto.seatingPreference !== undefined) allowedUpdates.seatingPreference = updateDto.seatingPreference;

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
    return { message: 'Your account has been deleted.' };
  }

  /**
   * Returns reservations + orders belonging to this member.
   * Uses InMemoryStoreService directly so Member 2's data is visible here.
   */
  async getBookingHistory(userId) {
    await this.findById(userId);
    const reservations = this.store.reservations
      .filter((r) => r.userId === userId)
      .map((r) => ({ ...r }));
    const orders = this.store.orders
      .filter((o) => o.userId === userId)
      .map((o) => ({ ...o }));
    return { reservations, orders };
  }

  async findAllForAdmin() {
    const users = await this.usersRepository.findAll();
    return users.map((u) => this.toPublicUser(u));
  }
}

Injectable()(UsersService);
Reflect.defineMetadata('design:paramtypes', [UsersRepository, InMemoryStoreService], UsersService);

module.exports = { UsersService };
