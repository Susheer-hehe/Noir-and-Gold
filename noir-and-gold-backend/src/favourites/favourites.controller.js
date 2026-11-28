'use strict';
/**
 * FavouritesController
 *
 * All routes require a valid JWT (strict JwtAuthGuard).
 * Mounted under /api/menu/favourites (prefix set in AppModule → 'menu').
 *
 * GET    /api/menu/favourites          — list saved dishes
 * POST   /api/menu/favourites          — add a dish
 * PATCH  /api/menu/favourites/:itemId  — update personal note
 * DELETE /api/menu/favourites/:itemId  — remove
 */
const {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} = require('@nestjs/common');
const { FavouritesService }                = require('./favourites.service');
const { AddFavouriteDto, UpdateFavouriteNoteDto } = require('./dto/favourites.dto');
const { JwtAuthGuard }                     = require('../common/guards/jwt-auth.guard');
const { CurrentUser }                      = require('../common/decorators/current-user.decorator');

class FavouritesController {
  constructor(favouritesService) {
    this.favouritesService = favouritesService;
  }

  getFavourites(user) {
    return this.favouritesService.getFavourites(user.userId);
  }

  addFavourite(user, dto) {
    return this.favouritesService.addFavourite(user.userId, dto);
  }

  updateFavouriteNote(user, itemId, dto) {
    return this.favouritesService.updateFavouriteNote(user.userId, itemId, dto);
  }

  removeFavourite(user, itemId) {
    return this.favouritesService.removeFavourite(user.userId, itemId);
  }
}

Controller('menu/favourites')(FavouritesController);
Reflect.defineMetadata('design:paramtypes', [FavouritesService], FavouritesController);

// GET /api/menu/favourites
{
  const desc = Object.getOwnPropertyDescriptor(FavouritesController.prototype, 'getFavourites');
  Get()(FavouritesController.prototype, 'getFavourites', desc);
  UseGuards(JwtAuthGuard)(FavouritesController.prototype, 'getFavourites', desc);
  CurrentUser()(FavouritesController.prototype, 'getFavourites', 0);
}

// POST /api/menu/favourites
{
  const desc = Object.getOwnPropertyDescriptor(FavouritesController.prototype, 'addFavourite');
  Post()(FavouritesController.prototype, 'addFavourite', desc);
  UseGuards(JwtAuthGuard)(FavouritesController.prototype, 'addFavourite', desc);
  CurrentUser()(FavouritesController.prototype, 'addFavourite', 0);
  Body()(FavouritesController.prototype, 'addFavourite', 1);
  Reflect.defineMetadata('design:paramtypes', [Object, AddFavouriteDto], FavouritesController.prototype, 'addFavourite');
}

// PATCH /api/menu/favourites/:itemId
{
  const desc = Object.getOwnPropertyDescriptor(FavouritesController.prototype, 'updateFavouriteNote');
  Patch(':itemId')(FavouritesController.prototype, 'updateFavouriteNote', desc);
  UseGuards(JwtAuthGuard)(FavouritesController.prototype, 'updateFavouriteNote', desc);
  CurrentUser()(FavouritesController.prototype, 'updateFavouriteNote', 0);
  Param('itemId')(FavouritesController.prototype, 'updateFavouriteNote', 1);
  Body()(FavouritesController.prototype, 'updateFavouriteNote', 2);
  Reflect.defineMetadata('design:paramtypes', [Object, String, UpdateFavouriteNoteDto], FavouritesController.prototype, 'updateFavouriteNote');
}

// DELETE /api/menu/favourites/:itemId
{
  const desc = Object.getOwnPropertyDescriptor(FavouritesController.prototype, 'removeFavourite');
  Delete(':itemId')(FavouritesController.prototype, 'removeFavourite', desc);
  HttpCode(HttpStatus.OK)(FavouritesController.prototype, 'removeFavourite', desc);
  UseGuards(JwtAuthGuard)(FavouritesController.prototype, 'removeFavourite', desc);
  CurrentUser()(FavouritesController.prototype, 'removeFavourite', 0);
  Param('itemId')(FavouritesController.prototype, 'removeFavourite', 1);
}

module.exports = { FavouritesController };
