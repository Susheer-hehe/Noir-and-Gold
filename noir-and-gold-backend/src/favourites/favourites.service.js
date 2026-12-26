'use strict';
const { Injectable, ConflictException, NotFoundException } = require('@nestjs/common');
const { PrismaService } = require('../database/prisma.service');
const { one, record } = require('../database/records');

class FavouritesService {
  constructor(db) {
    this.db = db;
  }

  async getFavourites(userId, itemId) {
    const rows = await this.db.favourites.findMany({
      where: { user_id: userId, menu_item_id: itemId },
      include: { menu_items: true },
      orderBy: { saved_at: 'asc' },
    });
    return rows.map((r) => ({
      menuItemId: r.menu_item_id,
      note: r.note || null,
      savedAt: r.saved_at,
      menuItem: r.menu_items.is_deleted ? null : record(r.menu_items),
    }));
  }
  async addFavourite(userId, { menuItemId, note }) {
    try {
      await this.db.$transaction(async (db) => {
        await one(
          db.$queryRaw`SELECT id FROM menu_items WHERE id=${menuItemId} AND NOT is_deleted FOR SHARE`.then(
            (rows) => rows[0],
          ),
        );
        await db.favourites.create({ data: { user_id: userId, menu_item_id: menuItemId, note: note || '' } });
      });
    } catch (e) {
      if (e.code === 'P2002') throw new ConflictException('This dish is already in your favourites.');
      throw e;
    }
    return (await this.getFavourites(userId, menuItemId))[0];
  }
  async updateFavouriteNote(userId, id, { note }) {
    const where = { user_id: userId, menu_item_id: id };
    if (note != null) await this.db.favourites.updateMany({ where, data: { note } });
    const [entry] = await this.getFavourites(userId, id);
    if (!entry) throw new NotFoundException('Dish not found.');
    return entry;
  }
  async removeFavourite(userId, id) {
    if (!(await this.db.favourites.deleteMany({ where: { user_id: userId, menu_item_id: id } })).count)
      throw new NotFoundException('Dish not found.');
    return { message: 'Dish removed from favourites.' };
  }
}
Injectable()(FavouritesService);
Reflect.defineMetadata('design:paramtypes', [PrismaService], FavouritesService);
module.exports = { FavouritesService };
