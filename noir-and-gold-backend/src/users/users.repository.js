'use strict';

const { ConflictException, Injectable, NotFoundException } = require('@nestjs/common');
const { PostgresService } = require('../database/postgres.service');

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
    const { rows } = await this.database.query(
      `INSERT INTO users (id, full_name, email, password_hash, role, dietary_preference, seating_preference)
       VALUES ($1,$2,lower($3),$4,$5,$6,$7)
       ON CONFLICT DO NOTHING RETURNING *`,
      [
        data.id || require('node:crypto').randomUUID(),
        data.fullName,
        data.email,
        data.passwordHash,
        data.role || 'member',
        data.dietaryPreference || null,
        data.seatingPreference || null,
      ],
    );
    if (!rows.length) throw new ConflictException('An account with this email already exists.');
    return mapUser(rows[0]);
  }

  async findByEmail(email) {
    const { rows } = await this.database.query(
      'SELECT * FROM users WHERE email = lower($1) AND is_active = true',
      [email],
    );
    return mapUser(rows[0]);
  }

  async findById(id) {
    const { rows } = await this.database.query('SELECT * FROM users WHERE id = $1 AND is_active = true', [
      id,
    ]);
    return mapUser(rows[0]);
  }

  async findAll() {
    const { rows } = await this.database.query(
      'SELECT * FROM users WHERE is_active = true ORDER BY created_at DESC',
    );
    return rows.map(mapUser);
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
    const values = entries.map(([, value]) => value);
    const setters = entries.map(([key], i) => `${columns[key]} = $${i + 2}`).join(', ');
    const { rows } = await this.database.query(
      `UPDATE users SET ${setters}, updated_at = now() WHERE id = $1 RETURNING *`,
      [id, ...values],
    );
    if (!rows[0]) throw new NotFoundException('User not found.');
    return mapUser(rows[0]);
  }

  async delete(id) {
    return this.database.transaction(async (client) => {
      const { rows } = await client.query(
        'SELECT id FROM users WHERE id = $1 AND is_active = true FOR UPDATE',
        [id],
      );
      if (!rows[0]) throw new NotFoundException('User not found.');
      await client.query(
        "UPDATE reservations SET guest_name='Deleted member', guest_email='deleted@example.invalid', dietary_preference=NULL, special_requests='' WHERE user_id=$1",
        [id],
      );
      await client.query(
        "UPDATE orders SET guest_name='Deleted member', guest_email='deleted@example.invalid', dietary_preference=NULL WHERE user_id=$1",
        [id],
      );
      await client.query(
        "UPDATE event_requests SET contact_name=NULL, contact_email=NULL, catering_notes='' WHERE user_id=$1",
        [id],
      );
      await client.query('UPDATE reviews SET guest_name=NULL, guest_email=NULL WHERE author_id=$1', [id]);
      await client.query('DELETE FROM users WHERE id = $1', [id]);
    });
  }
}

Injectable()(UsersRepository);
Reflect.defineMetadata('design:paramtypes', [PostgresService], UsersRepository);
module.exports = { UsersRepository, mapUser };
