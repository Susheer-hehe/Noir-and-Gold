'use strict';
const {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
  ForbiddenException,
} = require('@nestjs/common');
const { randomUUID } = require('node:crypto');
const { PostgresService } = require('../database/postgres.service');
const { one, list, save, member, record } = require('../database/records');

class PromotionsService {
  constructor(db) {
    this.db = db;
  }

  findActive() {
    return list(
      this.db,
      `SELECT * FROM promotions WHERE NOT is_archived AND
      (now() AT TIME ZONE 'Asia/Karachi')::date BETWEEN start_date AND end_date ORDER BY start_date`,
    );
  }
  findAll() {
    return list(this.db, 'SELECT * FROM promotions ORDER BY created_at');
  }
  findById(id) {
    return one(this.db, 'SELECT * FROM promotions WHERE id=$1', [id]);
  }
  create(data) {
    return save(this.db, 'promotions', { ...data, id: randomUUID(), title: data.title.trim() });
  }
  update(id, data) {
    return save(this.db, 'promotions', data, id);
  }
  archive(id) {
    return this.update(id, { isArchived: true });
  }
  async delete(id) {
    await one(this.db, 'DELETE FROM promotions WHERE id=$1 RETURNING id', [id]);
    return { message: `Promotion ${id} deleted.` };
  }
}
Injectable()(PromotionsService);
Reflect.defineMetadata('design:paramtypes', [PostgresService], PromotionsService);
module.exports = { PromotionsService };
