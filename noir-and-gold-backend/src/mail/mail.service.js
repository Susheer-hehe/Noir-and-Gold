'use strict';

/**
 * MailService — Email notifications (Member 3)
 *
 * In development / test mode: logs beautifully formatted emails to the terminal.
 * In production with SENDGRID_API_KEY set: sends via SendGrid.
 *
 * Usage:
 *   mailService.sendEventConfirmation(event)
 *   mailService.sendEventCancellation(event)
 *   mailService.sendReservationConfirmation(reservation)
 *   mailService.sendReservationCancellation(reservation)
 */

const { Injectable, Logger } = require('@nestjs/common');

class MailService {
  constructor() {
    this.logger = new Logger('MailService');
    this._sgClient = null;

    if (process.env.SENDGRID_API_KEY) {
      try {
        const sgMail = require('@sendgrid/mail');
        sgMail.setApiKey(process.env.SENDGRID_API_KEY);
        this._sgClient = sgMail;
        this.logger.log('SendGrid client initialised.');
      } catch {
        this.logger.warn('SendGrid package not installed — falling back to terminal logging.');
      }
    }
  }

  // ── Private helpers ─────────────────────────────────────────────────────────

  _divider() {
    return '─'.repeat(60);
  }

  _logEmail({ to, subject, body }) {
    const lines = [
      '',
      this._divider(),
      `📧  NOIR & GOLD — EMAIL NOTIFICATION`,
      this._divider(),
      `  To      : ${to}`,
      `  Subject : ${subject}`,
      this._divider(),
      body,
      this._divider(),
      '',
    ];
    this.logger.log(lines.join('\n'));
  }

  async _send({ to, subject, body }) {
    if (this._sgClient && process.env.SENDGRID_FROM_EMAIL) {
      try {
        await this._sgClient.send({
          to,
          from: process.env.SENDGRID_FROM_EMAIL,
          subject,
          text: body,
        });
        this.logger.log(`Email sent to ${to} via SendGrid.`);
        return;
      } catch (err) {
        this.logger.error(`SendGrid error: ${err.message}. Falling back to terminal.`);
      }
    }
    // Fall back to terminal logging
    this._logEmail({ to, subject, body });
  }

  // ── Public methods ──────────────────────────────────────────────────────────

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
      `  Time            : ${event.time}`,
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

    this._send({ to: reservation.guestEmail, subject, body });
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
