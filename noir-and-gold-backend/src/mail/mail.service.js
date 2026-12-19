'use strict';

const { setTimeout: delay } = require('node:timers/promises');
const { Injectable, Logger } = require('@nestjs/common');

class MailService {
  constructor() {
    this.logger = new Logger('MailService');
  }

  async _send({ to, subject, body }) {
    if (!to || to.endsWith('.invalid')) return;
    const { SENDGRID_API_KEY: key, SENDGRID_FROM_EMAIL: from } = process.env;
    if (!key || !from) {
      this.logger.warn('SendGrid is unconfigured. Notification skipped.');
      return;
    }
    for (let i = 0; i <= 3; i++) {
      try {
        const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
          method: 'POST',
          signal: AbortSignal.timeout(8000),
          headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            personalizations: [{ to: [{ email: to }] }],
            from: { email: from },
            subject,
            content: [{ type: 'text/plain', value: body }],
          }),
        });
        if (response.ok) return;
        this.logger.warn('SendGrid responded with ' + response.status);
        if (response.status < 500 && response.status !== 429) return;
      } catch {
        this.logger.warn('SendGrid connection failed.');
      }
      if (i < 3) await delay(1000 * 2 ** i, undefined, { ref: false });
    }
    this.logger.error('SendGrid retries exhausted.');
  }

  sendEventStatus(event) {
    return this._send({
      to: event.contactEmail,
      subject: 'Private event ' + event.status,
      body: `Event ${event.eventRef} at ${event.venue} on ${event.date} is ${event.status}. Deposit status: ${event.paymentStatus}.`,
    });
  }

  sendReceipt(row, status) {
    return this._send({
      to: row.contact_email,
      subject: status === 'paid' && row.status === 'confirmed' ? 'Event confirmed - deposit paid' : 'Deposit ' + status,
      body: `Event ${row.event_ref} at ${row.venue} on ${row.preferred_date}. Deposit ${status}: USD ${row.deposit_amount}.`,
    });
  }

  sendEventConfirmation(event) {
    const subject = `[NOIR & GOLD] Private Event Request Received — ${event.eventRef}`;
    const body = [
      `Dear ${event.contactName},`,
      '',
      `Thank you for reaching out to NOIR & GOLD for your private event.`,
      '',
      `  Event Reference : ${event.eventRef}`,
      `  Venue           : ${event.venue}`,
      `  Date            : ${event.date}`,
      `  Time            : ${event.time || 'To be arranged'}`,
      `  Guest Count     : ${event.guestCount}`,
      `  Event Type      : ${event.eventType}`,
      `  Deposit Due     : $${event.depositAmount.toFixed(2)}`,
      '',
      `Status: PENDING — Our events team will confirm your booking within 24 hours.`,
      '',
      `Warm regards,`,
      `NOIR & GOLD Events Team`,
    ].join('\n');

    this._send({ to: event.contactEmail, subject, body });
  }

  sendEventCancellation(event) {
    const subject = `[NOIR & GOLD] Private Event ${event.status.toUpperCase()} — ${event.eventRef}`;
    const body = [
      `Dear ${event.contactName},`,
      '',
      `Your private event request (${event.eventRef}) has been ${event.status}.`,
      '',
      `  Venue : ${event.venue}`,
      `  Date  : ${event.date}`,
      '',
      event.status === 'withdrawn'
        ? 'If you change your mind, please submit a new event request on our website.'
        : 'We apologise for any inconvenience. Please contact us to rebook.',
      '',
      `Warm regards,`,
      `NOIR & GOLD Events Team`,
    ].join('\n');

    this._send({ to: event.contactEmail, subject, body });
  }

  sendReservationConfirmation(reservation) {
    const subject = `[NOIR & GOLD] Table Reservation Confirmed — ${reservation.bookingRef}`;
    const body = [
      `Dear ${reservation.guestName},`,
      '',
      `Your table reservation at NOIR & GOLD is confirmed.`,
      '',
      `  Booking Reference : ${reservation.bookingRef}`,
      `  Date              : ${reservation.date}`,
      `  Time              : ${reservation.time}`,
      `  Party Size        : ${reservation.partySize}`,
      `  Zone              : ${reservation.zone}`,
      '',
      `We look forward to welcoming you.`,
      '',
      `Warm regards,`,
      `NOIR & GOLD Reservations`,
    ].join('\n');

    return this._send({ to: reservation.guestEmail, subject, body });
  }

  sendReviewInvite({ guestEmail, guestName, bookingRef, date, userId }) {
    const reviewUrl = process.env.REVIEW_URL?.trim();
    const body = [
      `Dear ${guestName},`,
      '',
      `Thank you for dining at NOIR & GOLD on ${date}. How was your visit?`,
      'We welcome a star rating and a few words about your experience.',
      '',
      reviewUrl ? `Leave a review at ${reviewUrl}` : 'Visit the reviews section of our website.',
      userId
        ? 'Sign in with the account you used to book.'
        : 'Use the same email address you gave us when booking.',
      `Your booking reference is ${bookingRef}.`,
      '',
      'The NOIR & GOLD team',
    ].join('\n');

    return this._send({ to: guestEmail, subject: 'How was your visit to NOIR & GOLD?', body });
  }

  sendReservationCancellation(reservation) {
    const subject = `[NOIR & GOLD] Reservation Cancelled — ${reservation.bookingRef}`;
    const body = [
      `Dear ${reservation.guestName},`,
      '',
      `Your reservation (${reservation.bookingRef}) has been cancelled.`,
      '',
      `We hope to welcome you again soon.`,
      '',
      `Warm regards,`,
      `NOIR & GOLD Reservations`,
    ].join('\n');

    this._send({ to: reservation.guestEmail, subject, body });
  }
}

Injectable()(MailService);

module.exports = { MailService };
