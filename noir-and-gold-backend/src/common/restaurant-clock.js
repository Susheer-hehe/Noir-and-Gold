'use strict';

const restaurantClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Karachi',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function restaurantNow() {
  const now = Object.fromEntries(restaurantClock.formatToParts().map(({ type, value }) => [type, value]));
  return `${now.year}-${now.month}-${now.day}T${now.hour}:${now.minute}`;
}

module.exports = { restaurantNow };
