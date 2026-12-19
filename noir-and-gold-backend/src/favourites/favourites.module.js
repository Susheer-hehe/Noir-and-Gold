'use strict';
const { Module } = require('@nestjs/common');
const { FavouritesController } = require('./favourites.controller');
const { FavouritesService }    = require('./favourites.service');
const { DatabaseModule }          = require('../database/database.module');

class FavouritesModule {}

Module({
  imports:     [DatabaseModule],
  controllers: [FavouritesController],
  providers:   [FavouritesService],
})(FavouritesModule);

module.exports = { FavouritesModule };
