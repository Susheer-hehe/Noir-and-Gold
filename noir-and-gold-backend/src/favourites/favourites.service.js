'use strict';
/**
 * FavouritesService — Members save / annotate / remove favourite menu items.
 *
 * Stored inside the user object in InMemoryStoreService:
 *   user.favourites = [{ menuItemId, note, savedAt }]
 *
 * Endpoints (all require JwtAuthGuard):
 *   GET    /api/menu/favourites          — list saved dishes
 *   POST   /api/menu/favourites          — add a dish
 *   PATCH  /api/menu/favourites/:itemId  — update personal note
 *   DELETE /api/menu/favourites/:itemId  — remove
 */
const { Injectable, NotFoundException, ConflictException } = require('@nestjs/common');
const { InMemoryStoreService } = require('../store/in-memory-store.service');

class FavouritesService {
  constructor(store) {
    this.store = store;
  }

  _getUser(userId) {
    const user = this.store.findUserById(userId);
    if (!user) throw new NotFoundException('User not found.');
    return user;
  }

  _liveUserRef(userId) {
    // Return reference to live user object so mutations persist
    return this.store.users.find((u) => u.id === userId);
  }

  getFavourites(userId) {
    const user = this._getUser(userId);
    const faves = user.favourites || [];
    // Enrich with menu item details
    return faves.map((f) => {
      const item = this.store.findMenuItemById(f.menuItemId);
      return { ...f, menuItem: item || null };
    });
  }

  addFavourite(userId, addDto) {
    const user = this._getUser(userId);
    const item = this.store.findMenuItemById(addDto.menuItemId);
    if (!item) throw new NotFoundException(`Menu item '${addDto.menuItemId}' not found.`);

    const liveUser = this._liveUserRef(userId);
    const alreadySaved = liveUser.favourites.some((f) => f.menuItemId === addDto.menuItemId);
    if (alreadySaved) throw new ConflictException('This dish is already in your favourites.');

    const entry = {
      menuItemId: addDto.menuItemId,
      note: addDto.note || null,
      savedAt: new Date().toISOString(),
    };
    liveUser.favourites.push(entry);
    liveUser.updatedAt = new Date().toISOString();

    return { ...entry, menuItem: item };
  }

  updateFavouriteNote(userId, menuItemId, updateDto) {
    const liveUser = this._liveUserRef(userId);
    if (!liveUser) throw new NotFoundException('User not found.');

    const idx = liveUser.favourites.findIndex((f) => f.menuItemId === menuItemId);
    if (idx === -1) throw new NotFoundException(`'${menuItemId}' is not in your favourites.`);

    liveUser.favourites[idx].note = updateDto.note !== undefined ? updateDto.note : liveUser.favourites[idx].note;
    liveUser.updatedAt = new Date().toISOString();

    const item = this.store.findMenuItemById(menuItemId);
    return { ...liveUser.favourites[idx], menuItem: item || null };
  }

  removeFavourite(userId, menuItemId) {
    const liveUser = this._liveUserRef(userId);
    if (!liveUser) throw new NotFoundException('User not found.');

    const idx = liveUser.favourites.findIndex((f) => f.menuItemId === menuItemId);
    if (idx === -1) throw new NotFoundException(`'${menuItemId}' is not in your favourites.`);

    liveUser.favourites.splice(idx, 1);
    liveUser.updatedAt = new Date().toISOString();

    return { message: 'Dish removed from favourites.' };
  }
}

Injectable()(FavouritesService);
Reflect.defineMetadata('design:paramtypes', [InMemoryStoreService], FavouritesService);

module.exports = { FavouritesService };
