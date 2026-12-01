'use strict';

/**
 * CreateEventDto — body for POST /api/events
 */

const {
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

IsDateString()(CreateEventDto.prototype, 'date');
IsNotEmpty()(CreateEventDto.prototype, 'date');

IsString()(CreateEventDto.prototype, 'time');
IsNotEmpty()(CreateEventDto.prototype, 'time');

IsInt()(CreateEventDto.prototype, 'guestCount');
Min(1)(CreateEventDto.prototype, 'guestCount');
Max(500)(CreateEventDto.prototype, 'guestCount');

IsOptional()(CreateEventDto.prototype, 'eventType');
IsString()(CreateEventDto.prototype, 'eventType');
MaxLength(80)(CreateEventDto.prototype, 'eventType');

IsString()(CreateEventDto.prototype, 'contactName');
IsNotEmpty()(CreateEventDto.prototype, 'contactName');
MaxLength(100)(CreateEventDto.prototype, 'contactName');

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
