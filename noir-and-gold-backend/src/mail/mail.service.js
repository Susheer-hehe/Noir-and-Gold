'use strict';

const { setTimeout: delay } = require('node:timers/promises');
const { Injectable, Logger } = require('@nestjs/common');

const { ConfigService } = require('@nestjs/config');
const { dateOnly } = require('../database/records');
const connectionFailures = new Set([
  'EAI_AGAIN', 'ENOTFOUND', 'ECONNREFUSED', 'ENETUNREACH', 'EHOSTUNREACH',
  'UND_ERR_CONNECT_TIMEOUT', 'ETIMEDOUT',
]);

class MailService {
  constructor(config) {
    this.logger = new Logger('MailService');
    this.credentials = config.get('emailjs');
    this.pending = Promise.resolve();
    this.nextSend = 0;
  }

  // Serialize sends across all notification types for EmailJS's one-request-per-second limit.
  _send({ to, subject, body }) {
    if (!to || to.endsWith('.invalid')) return 'Missing recipient';
    const keys = this.credentials;
    if (!keys?.service_id || !keys.template_id || !keys.user_id || !keys.accessToken) {
      this.logger.warn('EmailJS is unconfigured. Notification skipped.');
      return 'EmailJS settings missing';
    }
    this.pending = this.pending
      .then(() => this.deliver({ to_email: to, subject, message: body }))
      .catch((error) => {
        const reason = error.name === 'TimeoutError' ? 'Timeout' : error.cause?.code || 'Network error';
        this.logger.error('EmailJS request failed. ' + reason);
        if (reason === 'EACCES' || reason === 'EPERM') {
          return 'Backend network access to EmailJS is blocked. Check server permissions.';
        }
        if (connectionFailures.has(reason)) return 'EmailJS connection failed (' + reason + ')';
        if (reason === 'Timeout' || reason === 'ECONNRESET' || reason === 'UND_ERR_SOCKET')
          return 'EmailJS did not confirm delivery. Check Email History before resending.';
        return 'EmailJS connection failed';
      });
    return this.pending;
  }

  async deliver(template_params) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const wait = this.nextSend - Date.now();
      if (wait > 0) await delay(wait);
      this.nextSend = Date.now() + 1050;
      let response;
      try {
        response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
          method: 'POST',
          signal: AbortSignal.timeout(8000),
          // Avoid reusing an idle connection after a previous notification.
          headers: { 'Content-Type': 'application/json', Connection: 'close' },
          body: JSON.stringify({ ...this.credentials, template_params }),
        });
      } catch (error) {
        const cause = error.cause;
        // A lost response may mean the email was sent. Retry only connection failures.
        const retryable = connectionFailures.has(cause?.code) &&
          (cause.code !== 'ETIMEDOUT' || cause.syscall === 'connect');
        if (!retryable || attempt === 2) throw error;
        this.logger.warn('EmailJS connection failed (' + cause.code + '). Retrying.');
        await delay(1500 * 2 ** attempt);
        continue;
      }
      if (response.ok) {
        this.logger.log('EmailJS accepted the notification.');
        return 'accepted';
      }
      // Classify provider errors without logging keys, addresses or message bodies.
      const text = await response.text();
      const hint = [
        [/private key|accessToken/i, 'Check the EmailJS private key'],
        [/public key|user_id/i, 'Check the EmailJS public key'],
        [/template/i, 'Check the EmailJS template ID and fields'],
        [/service id|service_id/i, 'Check the EmailJS service ID'],
        [/recipient|address/i, 'Check the template recipient field'],
        [/non-browser|server.side|origin/i, 'Check EmailJS server-side access'],
        [/gmail|oauth|invalid_grant/i, 'Check the Gmail connection in EmailJS'],
        [/quota|limit/i, 'Check EmailJS sending limits'],
      ].find(([pattern]) => pattern.test(text))?.[1] || 'Check EmailJS settings';
      const reason = hint + ' (HTTP ' + response.status + ')';
      this.logger.warn(reason);
      if (attempt === 2 || (response.status !== 429 && response.status < 500)) return reason;
      if (attempt < 2) await delay(1500 * 2 ** attempt);
    }
  }

  sendWelcome({ email, fullName }) {
    return this._send({
      to: email,
      subject: 'Welcome to Noir & Gold',
      body:
        'Dear ' +
        fullName +
        ',\n\nYour account is ready. You can now save dishes, reserve a table and manage your bookings.',
    });
  }

  sendOrderConfirmation(order) {
    const lines = order.items.map(
      (item) => item.quantity + ' x ' + item.name + ' - USD ' + item.finalTotal.toFixed(2),
    );
    return this._send({
      to: order.guestEmail,
      subject: 'Order confirmed - Noir & Gold',
      body: [
        'Dear ' + order.guestName + ',',
        '',
        'Your payment was received. Your order is confirmed.',
        'Order reference: ' + order.id,
        '',
        ...lines,
        '',
        'Total paid: USD ' + order.finalTotal.toFixed(2),
      ].join('\n'),
    });
  }

  sendEventStatus(event) {
    return this._send({
      to: event.contactEmail,
      subject: 'Private event ' + event.status,
      body: `Event ${event.eventRef} at ${event.venue} on ${event.date} is ${event.status}. Deposit status: ${event.paymentStatus}.`,
    });
  }

  sendTestReceipt(to, { label, reference, amount }) {
    return this._send({
      to,
      subject: '[TEST] ' + label + ' · ' + reference,
      body: label + ' simulation completed. Reference ' + reference +
        '. Simulated amount USD ' + amount.toFixed(2) +
        '. No money was charged and no order or booking was created or changed.',
    });
  }

  sendReceipt(row, status) {
    return this._send({
      to: row.contact_email,
      subject:
        status === 'paid' && row.status === 'confirmed'
          ? 'Event confirmed - deposit paid'
          : 'Deposit ' + status,
      body: `Event ${row.event_ref} at ${row.venue} on ${dateOnly(row.preferred_date)}. Deposit ${status}: USD ${Number(row.deposit_amount).toFixed(2)}.`,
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
      ...(reservation.depositPaid != null ? ['Deposit paid: USD ' + reservation.depositPaid.toFixed(2)] : []),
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
Reflect.defineMetadata('design:paramtypes', [ConfigService], MailService);

module.exports = { MailService };
