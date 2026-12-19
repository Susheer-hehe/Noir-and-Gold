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

class FavouritesService {
  constructor(db) {
    this.db = db;
  }

  async getFavourites(userId, itemId) {
    const rows = await list(
      this.db,
      `SELECT f.menu_item_id, nullif(f.note,'') AS note, f.saved_at, row_to_json(m) AS dish
      FROM favourites f LEFT JOIN menu_items m ON f.menu_item_id=m.id AND NOT m.is_deleted
      WHERE user_id=$1 AND ($2::text IS NULL OR menu_item_id=$2) ORDER BY saved_at`,
      [userId, itemId],
    );
    return rows.map(({ dish, ...entry }) => ({ ...entry, menuItem: record(dish) }));
  }
  async addFavourite(userId, { menuItemId, note }) {
    try {
      await one(
        this.db,
        `INSERT INTO favourites(user_id,menu_item_id,note)
        SELECT $1,id,$3 FROM menu_items WHERE id=$2 AND NOT is_deleted RETURNING menu_item_id`,
        [userId, menuItemId, note || ''],
      );
    } catch (e) {
      if (e.code === '23505') throw new ConflictException('This dish is already in your favourites.');
      throw e;
    }
    return (await this.getFavourites(userId, menuItemId))[0];
  }
  async updateFavouriteNote(userId, id, { note }) {
    await one(
      this.db,
      'UPDATE favourites SET note=coalesce($3,note) WHERE user_id=$1 AND menu_item_id=$2 RETURNING menu_item_id',
      [userId, id, note],
    );
    return (await this.getFavourites(userId, id))[0];
  }
  async removeFavourite(userId, id) {
    await one(this.db, 'DELETE FROM favourites WHERE user_id=$1 AND menu_item_id=$2 RETURNING menu_item_id', [
      userId,
      id,
    ]);
    return { message: 'Dish removed from favourites.' };
  }
}
Injectable()(FavouritesService);
Reflect.defineMetadata('design:paramtypes', [PostgresService], FavouritesService);
module.exports = { FavouritesService };
