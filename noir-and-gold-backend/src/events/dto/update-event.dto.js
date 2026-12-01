'use strict';

/**
 * UpdateEventDto — body for PATCH /api/events/:id
 */

const {
  IsString,
  IsOptional,
  IsDateString,
  IsInt,
  Min,
  Max,
  IsIn,
  Matches,
  MaxLength,
  ValidateIf,
} = require('class-validator');

const { EVENT_STATUS, PRIVATE_EVENT_VENUES } = require('../../common/constants');

const validStatuses = Object.values(EVENT_STATUS);

class UpdateEventDto {}

const whenProvided = ValidateIf((_, value) => value !== undefined);
whenProvided(UpdateEventDto.prototype, 'venue');
IsIn(PRIVATE_EVENT_VENUES)(UpdateEventDto.prototype, 'venue');

whenProvided(UpdateEventDto.prototype, 'date');
Matches(/^\d{4}-\d{2}-\d{2}$/)(UpdateEventDto.prototype, 'date');
IsDateString({ strict: true })(UpdateEventDto.prototype, 'date');

whenProvided(UpdateEventDto.prototype, 'time');
Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/)(UpdateEventDto.prototype, 'time');

IsOptional()(UpdateEventDto.prototype, 'guestCount');
IsInt()(UpdateEventDto.prototype, 'guestCount');
Min(1)(UpdateEventDto.prototype, 'guestCount');
Max(500)(UpdateEventDto.prototype, 'guestCount');

IsOptional()(UpdateEventDto.prototype, 'eventType');
IsString()(UpdateEventDto.prototype, 'eventType');
MaxLength(80)(UpdateEventDto.prototype, 'eventType');

IsOptional()(UpdateEventDto.prototype, 'specialRequests');
IsString()(UpdateEventDto.prototype, 'specialRequests');
MaxLength(1000)(UpdateEventDto.prototype, 'specialRequests');

whenProvided(UpdateEventDto.prototype, 'status');
IsIn(validStatuses)(UpdateEventDto.prototype, 'status');

module.exports = { UpdateEventDto };
