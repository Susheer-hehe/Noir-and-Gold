'use strict';

const { ConflictException, Injectable, NotFoundException } = require('@nestjs/common');
const { PrismaService } = require('../database/prisma.service');

const mapUser = (row) =>
  row && {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    dietaryPreference: row.dietary_preference,
    seatingPreference: row.seating_preference,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

class UsersRepository {
  constructor(database) {
    this.database = database;
  }

  async create(data) {
    try {
      return mapUser(
        await this.database.users.create({
          data: {
            id: data.id || require('node:crypto').randomUUID(),
            full_name: data.fullName,
            email: data.email.toLowerCase(),
            password_hash: data.passwordHash,
            role: data.role || 'member',
            dietary_preference: data.dietaryPreference || null,
            seating_preference: data.seatingPreference || null,
          },
        }),
      );
    } catch (e) {
      if (e.code === 'P2002') throw new ConflictException('An account with this email already exists.');
      throw e;
    }
  }
  async findByEmail(email) {
    return mapUser(
      await this.database.users.findUnique({ where: { email: email.toLowerCase(), is_active: true } }),
    );
  }
  async findById(id) {
    return mapUser(await this.database.users.findUnique({ where: { id, is_active: true } }));
  }
  async findAll() {
    return (
      await this.database.users.findMany({ where: { is_active: true }, orderBy: { created_at: 'desc' } })
    ).map(mapUser);
  }
  async update(id, updates) {
    const columns = {
      fullName: 'full_name',
      email: 'email',
      passwordHash: 'password_hash',
      dietaryPreference: 'dietary_preference',
      seatingPreference: 'seating_preference',
      isActive: 'is_active',
    };
    const entries = Object.entries(updates).filter(([key]) => columns[key]);
    if (!entries.length) return this.findById(id);
    const data = Object.fromEntries(entries.map(([k, v]) => [columns[k], v]));
    try {
      return mapUser(
        await this.database.users.update({ where: { id }, data: { ...data, updated_at: new Date() } }),
      );
    } catch (e) {
      if (e.code === 'P2025') throw new NotFoundException('User not found.');
      if (e.code === 'P2002') throw new ConflictException('Email already in use.');
      throw e;
    }
  }
  async delete(id) {
    return this.database.$transaction(async (client) => {
      const [user] = await client.$queryRaw`SELECT id FROM users WHERE id=${id} AND is_active FOR UPDATE`;
      if (!user) throw new NotFoundException('User not found.');
      const where = { user_id: id },
        data = {
          guest_name: 'Deleted member',
          guest_email: 'deleted@example.invalid',
          dietary_preference: null,
        };
      await client.reservations.updateMany({ where, data: { ...data, special_requests: '' } });
      await client.$executeRaw`
        UPDATE reservations
        SET status = 'cancelled', updated_at = now()
        WHERE user_id = ${id}
          AND status = 'confirmed'
          AND reservation_date + reservation_time > (now() AT TIME ZONE 'Asia/Karachi')
      `;
      await client.orders.updateMany({ where, data });
      await client.event_requests.updateMany({
        where,
        data: { contact_name: null, contact_email: null, catering_notes: '' },
      });
      await client.reviews.updateMany({
        where: { author_id: id },
        data: { guest_name: null, guest_email: null },
      });
      await client.users.delete({ where: { id } });
    });
  }
}

Injectable()(UsersRepository);
Reflect.defineMetadata('design:paramtypes', [PrismaService], UsersRepository);
module.exports = { UsersRepository, mapUser };
