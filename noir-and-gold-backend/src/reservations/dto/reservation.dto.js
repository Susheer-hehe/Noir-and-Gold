'use strict';

const {
  IsDateString,
  IsEmail,
  IsInt,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
} = require('class-validator');

class ReservationDetailsDto {}

Matches(/\S/, { message: 'tableId must be a non-empty string.' })(ReservationDetailsDto.prototype, 'tableId');

Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be in YYYY-MM-DD format.' })(
  ReservationDetailsDto.prototype,
  'date',
);
IsDateString({ strict: true })(ReservationDetailsDto.prototype, 'date');

Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/, { message: 'time must be in 24-hour HH:mm format.' })(
  ReservationDetailsDto.prototype,
  'time',
);

IsInt()(ReservationDetailsDto.prototype, 'partySize');
Min(1)(ReservationDetailsDto.prototype, 'partySize');

const whenProvided = ValidateIf((_, value) => value !== undefined);
whenProvided(ReservationDetailsDto.prototype, 'specialRequests');
IsString()(ReservationDetailsDto.prototype, 'specialRequests');
MaxLength(1000)(ReservationDetailsDto.prototype, 'specialRequests');

class CreateReservationDto extends ReservationDetailsDto {}

whenProvided(CreateReservationDto.prototype, 'name');
Matches(/\S/)(CreateReservationDto.prototype, 'name');
MaxLength(100)(CreateReservationDto.prototype, 'name');
whenProvided(CreateReservationDto.prototype, 'notes');
IsString()(CreateReservationDto.prototype, 'notes');
MaxLength(1000)(CreateReservationDto.prototype, 'notes');

whenProvided(CreateReservationDto.prototype, 'guestName');
Matches(/\S/, { message: 'guestName must be a non-empty string.' })(
  CreateReservationDto.prototype,
  'guestName',
);
MaxLength(100)(CreateReservationDto.prototype, 'guestName');

whenProvided(CreateReservationDto.prototype, 'guestEmail');
IsEmail()(CreateReservationDto.prototype, 'guestEmail');

class ManualReservationDto extends CreateReservationDto {}
whenProvided(ManualReservationDto.prototype, 'source');
require('class-validator').IsIn(['walk-in', 'phone'])(ManualReservationDto.prototype, 'source');

class UpdateReservationDto extends ReservationDetailsDto {}

for (const field of ['tableId', 'date', 'time', 'partySize']) {
  whenProvided(UpdateReservationDto.prototype, field);
}

module.exports = { ManualReservationDto, CreateReservationDto, UpdateReservationDto };
