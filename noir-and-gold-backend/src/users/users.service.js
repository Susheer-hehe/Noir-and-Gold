'use strict';

const { BadRequestException, Injectable, NotFoundException } = require('@nestjs/common');
const { UsersRepository } = require('./users.repository');
const { PostgresService } = require('../database/postgres.service');

const { orders } = require('../database/history');
const { mapReservation } = require('../reservations/reservations.service');
class UsersService {
  constructor(usersRepository, database) {
    this.usersRepository = usersRepository;
    this.database = database;
  }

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
    if (
      !updateDto ||
      typeof updateDto !== 'object' ||
      Array.isArray(updateDto) ||
      Object.keys(updateDto).length === 0
    ) {
      throw new BadRequestException('Provide at least one profile field to update in a JSON object.');
    }
    await this.findById(userId);
    const allowedUpdates = {};
    if (updateDto.fullName !== undefined) allowedUpdates.fullName = updateDto.fullName;
    if (updateDto.dietaryPreference !== undefined)
      allowedUpdates.dietaryPreference = updateDto.dietaryPreference;
    if (updateDto.seatingPreference !== undefined)
      allowedUpdates.seatingPreference = updateDto.seatingPreference;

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

  async getBookingHistory(userId) {
    await this.findById(userId);
    const { rows: reservationRows } = await this.database.query(
      'SELECT * FROM reservations WHERE user_id = $1 ORDER BY reservation_date DESC, reservation_time DESC',
      [userId],
    );
    return {
      reservations: reservationRows.map(mapReservation),
      orders: await orders(this.database, { userId }),
    };
  }

  async findAllForAdmin() {
    const users = await this.usersRepository.findAll();
    return users.map((u) => this.toPublicUser(u));
  }
}

Injectable()(UsersService);
Reflect.defineMetadata('design:paramtypes', [UsersRepository, PostgresService], UsersService);

module.exports = { UsersService };
