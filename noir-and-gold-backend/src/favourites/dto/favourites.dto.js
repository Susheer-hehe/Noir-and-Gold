'use strict';
/**
 * Favourites DTOs
 */
const { IsString, IsOptional, MaxLength } = require('class-validator');

class AddFavouriteDto {}
IsString()(AddFavouriteDto.prototype, 'menuItemId');
IsOptional()(AddFavouriteDto.prototype, 'note');
IsString()(AddFavouriteDto.prototype, 'note');
MaxLength(300)(AddFavouriteDto.prototype, 'note');

class UpdateFavouriteNoteDto {}
IsOptional()(UpdateFavouriteNoteDto.prototype, 'note');
IsString()(UpdateFavouriteNoteDto.prototype, 'note');
MaxLength(300)(UpdateFavouriteNoteDto.prototype, 'note');

module.exports = { AddFavouriteDto, UpdateFavouriteNoteDto };
