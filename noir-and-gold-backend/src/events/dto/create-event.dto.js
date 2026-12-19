'use strict';

/**
 * CreateEventDto — body for POST /api/events
 */

const {
  Matches,
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEmail,
  IsDateString,
  IsInt,
  Min,
  Max,
  IsIn,
  MaxLength,
} = require('class-validator');

const { PRIVATE_EVENT_VENUES } = require('../../common/constants');

class CreateEventDto {
  // venue, date, time, guestCount, eventType, contactName, contactEmail,
  // specialRequests, guestName, guestEmail (for walk-ins)
}

IsIn(PRIVATE_EVENT_VENUES)(CreateEventDto.prototype, 'venue');
IsNotEmpty()(CreateEventDto.prototype, 'venue');

Matches(/^\d{4}-\d{2}-\d{2}$/)(CreateEventDto.prototype, 'date');
IsDateString({strict:true})(CreateEventDto.prototype, 'date');
IsNotEmpty()(CreateEventDto.prototype, 'date');

Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/)(CreateEventDto.prototype, 'time');
IsOptional()(CreateEventDto.prototype, 'time');

IsOptional()(CreateEventDto.prototype, 'notes');
IsString()(CreateEventDto.prototype, 'notes');
MaxLength(1000)(CreateEventDto.prototype, 'notes');

IsInt()(CreateEventDto.prototype, 'guestCount');
Min(1)(CreateEventDto.prototype, 'guestCount');
Max(500)(CreateEventDto.prototype, 'guestCount');

IsOptional()(CreateEventDto.prototype, 'eventType');
IsString()(CreateEventDto.prototype, 'eventType');
MaxLength(80)(CreateEventDto.prototype, 'eventType');

IsOptional()(CreateEventDto.prototype, 'contactName');
IsString()(CreateEventDto.prototype, 'contactName');
IsNotEmpty()(CreateEventDto.prototype, 'contactName');
MaxLength(100)(CreateEventDto.prototype, 'contactName');

IsOptional()(CreateEventDto.prototype, 'contactEmail');
IsEmail()(CreateEventDto.prototype, 'contactEmail');
IsNotEmpty()(CreateEventDto.prototype, 'contactEmail');

IsOptional()(CreateEventDto.prototype, 'specialRequests');
IsString()(CreateEventDto.prototype, 'specialRequests');
MaxLength(1000)(CreateEventDto.prototype, 'specialRequests');

// Walk-in fields
IsOptional()(CreateEventDto.prototype, 'guestName');
IsString()(CreateEventDto.prototype, 'guestName');

IsOptional()(CreateEventDto.prototype, 'guestEmail');
IsEmail()(CreateEventDto.prototype, 'guestEmail');

module.exports = { CreateEventDto };
