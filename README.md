# Noir & Gold

## Run the full app

Use Node.js 22.12 or later. On this Windows workspace the dependencies and PostgreSQL cluster are already installed. Double-click Open-Noir-Gold.cmd to launch the site in your browser, or from the repository root run `npm start`. Keep that terminal open and visit [the restaurant](http://127.0.0.1:3000). The [health check](http://127.0.0.1:3000/api/health) should return a successful response.

The root command builds the frontend, checks the configured local PostgreSQL cluster and starts NestJS. NestJS serves the frontend and the API from one port. Stop the web server with Ctrl+C. The bundled PostgreSQL server stays running until you use `npm run db:stop`.

On another computer, run `npm run setup` to install both sets of dependencies. Configure the backend using its .env.example and provide a running PostgreSQL database. The automatic database startup only applies to the existing Windows cluster in the backend folder when its local port matches DATABASE_URL.

## Database

NestJS uses Prisma ORM with the existing PostgreSQL database. The backend install generates Prisma Client automatically. Keep your current `DATABASE_URL` and pgAdmin connection. See [database setup](noir-and-gold-backend/database/README.md) for migrations and tests.

## Use and develop

- Click a dining chair in the 3D tour to approach that side of the table. Choose a date, Karachi time and party size. The reservation applies to the table. Sign in to confirm.
- The floor plan and reservation list show live availability. New tables without a corresponding 3D model can be booked using the list.
- The React components, CSS and Three.js scene are in `noir-and-gold-frontend/src`. Run `npm --prefix noir-and-gold-frontend run watch` in another terminal while editing the frontend, then refresh the browser.
- Run `npm --prefix noir-and-gold-frontend test` for the chair selection and camera tests.
- NestJS routes are under `/api`. The client uses the current origin. Bookings and orders are real database operations.

## Safepay sandbox checkout

Set SAFEPAY_ENVIRONMENT=sandbox in the backend .env and fill in SAFEPAY_API_KEY, SAFEPAY_SECRET_KEY and SAFEPAY_WEBHOOK_SECRET from the same sandbox. Restart the server. Safepay takes priority for new checkouts. Existing USD prices and the 20% table deposit stay unchanged. Live Safepay payments are disabled.

Choose Open Safepay and keep the restaurant tab open. Return there after testing. The backend checks the transaction directly with Safepay. If automatic checking times out, use Check payment status. A return URL alone never marks a payment paid. For a different local origin set SAFEPAY_RETURN_ORIGIN.

For confirmation when the customer closes the tab, configure a publicly reachable HTTPS endpoint ending in /api/payments/safepay/webhook in Safepay Developers. A remote webhook cannot reach localhost. Safepay refund requests, including booking conflicts, require manual handling in the merchant dashboard. The webhook can reconcile a fully refunded tracker.

## Stripe checkout

Clear SAFEPAY_ENVIRONMENT to select Stripe for new checkouts.


1. Open [Stripe sandbox API keys](https://dashboard.stripe.com/test/apikeys). Set `STRIPE_PUBLISHABLE_KEY` and `STRIPE_SECRET_KEY` in `noir-and-gold-backend/.env` using the matching sandbox keys. Keep secrets out of React, Git and chat.
2. Install the [Stripe CLI](https://docs.stripe.com/stripe-cli), run `stripe login`, then leave the listener running in a second terminal.

   ```powershell
   stripe listen --events payment_intent.succeeded,charge.refunded,refund.updated --forward-to http://127.0.0.1:3000/api/payments/webhook
   ```

3. Set `STRIPE_WEBHOOK_SECRET` in the backend .env to the listener's signing secret. Restart the app with `npm start` from the project root.
4. Request an event as a member. After an administrator approves it, open Events and choose Pay deposit. Use a [Stripe test card](https://docs.stripe.com/testing) in test mode. The app confirms the event after verifying the signed payment notification. If confirmation is delayed, reopen Events to check its status.

Food orders charge the full discounted total. Online table reservations charge a deposit of 20% of the minimum spend. Pending checkouts are stored separately and do not reserve inventory. For Stripe, a signed payment webhook triggers a fresh price and availability check before the order or booking is confirmed. If the price or availability changed, the server requests a refund. Customer cancellations of confirmed tables require manual deposit review. Manual staff bookings remain separate.

Event approval does not contact Stripe. The customer starts payment after approval. Only the owner can edit or withdraw a request. Admins can approve or decline pending requests.

The server calculates the USD deposit and reuses its pending PaymentIntent. Without Stripe keys, local development keeps mock intents for backend tests and checkout cannot collect payments. For deployment use HTTPS, matching live keys and the signing secret from the deployed webhook endpoint. Keep sandbox and live databases separate.
