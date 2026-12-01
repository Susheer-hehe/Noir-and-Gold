'use strict';

/**
 * PaymentsService — Stripe integration / mock (Member 3)
 *
 * POST /api/payments/create-intent
 *   Creates a Stripe PaymentIntent for private event deposits.
 *   • With STRIPE_SECRET_KEY env: calls the real Stripe API.
 *   • Without it: returns a realistic mock secret for front-end testing.
 */

const { BadRequestException, Injectable, Logger } = require('@nestjs/common');
const { v4: uuidv4 } = require('uuid');
const { InMemoryStoreService } = require('../store/in-memory-store.service');

class PaymentsService {
  constructor(store) {
    this.store = store;
    this.logger = new Logger('PaymentsService');
    this._stripe = null;

    if (process.env.STRIPE_SECRET_KEY) {
      try {
        const Stripe = require('stripe');
        this._stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2023-10-16' });
        this.logger.log('Stripe client initialised.');
      } catch {
        this.logger.warn('stripe package not installed — running in mock mode.');
      }
    } else {
      this.logger.warn('STRIPE_SECRET_KEY not set — PaymentsService is running in MOCK mode.');
    }
  }

  /**
   * Create (or mock) a Stripe PaymentIntent for the deposit on an event.
   *
   * @param {string} eventId   - ID of the event in the store
   * @param {object} [user]    - Authenticated user (or null for guest)
   * @returns PaymentIntent-like object
   */
  async createIntent({ eventId, eventRef }) {
    // Resolve the event
    let event;
    if (eventId) {
      event = this.store.eventRequests.find((e) => e.id === eventId);
    } else if (eventRef) {
      event = this.store.eventRequests.find((e) => e.eventRef === eventRef);
    }

    if (!event) {
      throw new BadRequestException('Event not found. Provide a valid eventId or eventRef.');
    }

    if (event.depositPaid) {
      throw new BadRequestException(`Deposit for event ${event.eventRef} has already been paid.`);
    }

    const amountCents = Math.round(event.depositAmount * 100);
    const description = `Deposit for NOIR & GOLD private event ${event.eventRef} — ${event.venue}`;

    if (this._stripe) {
      // Real Stripe call
      const intent = await this._stripe.paymentIntents.create({
        amount: amountCents,
        currency: 'usd',
        description,
        metadata: {
          eventRef: event.eventRef,
          eventId: event.id,
          ...(event.contactEmail && { contactEmail: event.contactEmail }),
        },
      });

      this.logger.log(`Stripe PaymentIntent created: ${intent.id} for ${event.eventRef}`);
      return {
        clientSecret: intent.client_secret,
        paymentIntentId: intent.id,
        amount: event.depositAmount,
        currency: 'usd',
        eventRef: event.eventRef,
        description,
        mode: 'live',
      };
    }

    // ── Mock mode ───────────────────────────────────────────────────────────
    const mockId = `pi_mock_${uuidv4().replace(/-/g, '').slice(0, 24)}`;
    const mockSecret = `${mockId}_secret_${uuidv4().replace(/-/g, '').slice(0, 16)}`;

    this.logger.log(`[MOCK] PaymentIntent for ${event.eventRef}: ${mockId}`);

    return {
      clientSecret: mockSecret,
      paymentIntentId: mockId,
      amount: event.depositAmount,
      currency: 'usd',
      eventRef: event.eventRef,
      description,
      mode: 'mock',
      _mockNote: 'Set STRIPE_SECRET_KEY in .env to use real Stripe. Use this clientSecret with Stripe.js in test mode.',
    };
  }
}

Injectable()(PaymentsService);
Reflect.defineMetadata('design:paramtypes', [InMemoryStoreService], PaymentsService);

module.exports = { PaymentsService };
