'use strict';
const { Injectable, NotFoundException } = require('@nestjs/common');
const { randomUUID } = require('node:crypto');
const { PrismaService } = require('../database/prisma.service');
const { one, list, save } = require('../database/records');

class PromotionsService {
  constructor(db) {
    this.db = db;
  }

  findActive() {
    const today = new Date(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date()));
    return list(
      this.db.promotions.findMany({
        where: { is_archived: false, start_date: { lte: today }, end_date: { gte: today } },
        orderBy: { start_date: 'asc' },
      }),
    );
  }
  findAll() {
    return list(this.db.promotions.findMany({ orderBy: { created_at: 'asc' } }));
  }
  findById(id) {
    return one(this.db.promotions.findUnique({ where: { id } }));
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
    if (!(await this.db.promotions.deleteMany({ where: { id } })).count)
      throw new NotFoundException('Promotion not found.');
    return { message: `Promotion ${id} deleted.` };
  }
}
Injectable()(PromotionsService);
Reflect.defineMetadata('design:paramtypes', [PrismaService], PromotionsService);
module.exports = { PromotionsService };
