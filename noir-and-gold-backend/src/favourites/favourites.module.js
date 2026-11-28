'use strict';
const { Module } = require('@nestjs/common');
const { FavouritesController } = require('./favourites.controller');
const { FavouritesService }    = require('./favourites.service');
const { StoreModule }          = require('../store/store.module');

class FavouritesModule {}

Module({
  imports:     [StoreModule],
  controllers: [FavouritesController],
  providers:   [FavouritesService],
})(FavouritesModule);

module.exports = { FavouritesModule };
