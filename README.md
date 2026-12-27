# Noir & Gold

## Run the full app

Use Node.js 22.12 or later. On this Windows workspace the dependencies and PostgreSQL cluster are already installed. Double-click Open-Noir-Gold.cmd to launch the site in your browser, or from the repository root run `npm start`. Keep that terminal open and visit [the restaurant](http://127.0.0.1:3002). The [health check](http://127.0.0.1:3002/api/health) should return a successful response.

The root command builds the frontend, checks the configured local PostgreSQL cluster and starts NestJS. NestJS serves the frontend and the API from one port. Stop the web server with Ctrl+C. The bundled PostgreSQL server stays running until you use `npm run db:stop`.

On another computer, run `npm run setup` to install both sets of dependencies. Configure the backend using its .env.example and provide a running PostgreSQL database. The automatic database startup only applies to the existing Windows cluster in the backend folder when its local port matches DATABASE_URL.

### Open the app automatically for email testing

Double-click `Open-Noir-Gold-3002.cmd` in the project folder or run `npm.cmd run start:3002` in your Windows terminal from the repository root. Keep the terminal open. The launcher opens [Noir & Gold on port 3002](http://127.0.0.1:3002) after startup. You can verify the [API health on port 3002](http://127.0.0.1:3002/api/health) before retrying **Admin → Events → Resend approval email**.

## Local admin sign-in

Open [Noir & Gold on port 3002](http://127.0.0.1:3002), select **Sign in**, and use `shaheer.admin@example.com` for the local demo admin account. The administrator configured through `ADMIN_EMAIL` is a separate account with its own password.

## Database

Run `npm run studio` from the repository root in a separate terminal. Keep it running and open [Prisma Studio at http://localhost:5555](http://localhost:5555) to browse your database.

NestJS uses Prisma ORM with the existing PostgreSQL database. The backend install generates Prisma Client automatically. Keep your current `DATABASE_URL` and pgAdmin connection. See [database setup](noir-and-gold-backend/database/README.md) for migrations and tests.

## Use and develop

- Click a dining chair in the 3D tour to approach that side of the table. Choose a date, Karachi time and party size. The reservation applies to the table. Sign in to confirm.
- The floor plan and reservation list show live availability. New tables without a corresponding 3D model can be booked using the list.
- The React components, CSS and Three.js scene are in `noir-and-gold-frontend/src`. Run `npm --prefix noir-and-gold-frontend run watch` in another terminal while editing the frontend, then refresh the browser.
- Run `npm --prefix noir-and-gold-frontend test` for the chair selection and camera tests.
- NestJS routes are under `/api`. The client uses the current origin. Bookings and orders are real database operations.

## EmailJS notifications

Set `EMAILJS_SERVICE_ID`, `EMAILJS_TEMPLATE_ID`, `EMAILJS_PUBLIC_KEY` and `EMAILJS_PRIVATE_KEY` in the backend `.env`. Use server-side access in EmailJS. The shared template uses `{{to_email}}` for the recipient, `{{subject}}` for the subject and `{{message}}` for the body. Restart NestJS after changing settings.

Registration, paid orders, bookings, private event updates, event receipts and review invitations use this template. Missing settings disable delivery. Notifications queue in memory, so a server restart can interrupt pending sends. Tests use simulated delivery.

## Admin test checkout

Sign in as an admin at http://127.0.0.1:3002 and start your own table reservation, food order or approved event deposit. At checkout, choose **Skip payment (test)** for a simulated receipt or **Continue to payment** for the regular gateway.

The test rolls back the database changes and emails a test receipt to the signed-in admin. Checkout shows whether EmailJS accepted it. No charge, new booking, order or revenue is recorded. The cart stays intact and an approved event's deposit stays pending. The test is available only from loopback outside production with sandbox or test credentials, or with payment providers disabled.

## Safepay sandbox checkout

Set SAFEPAY_ENVIRONMENT=sandbox in the backend .env and fill in SAFEPAY_API_KEY, SAFEPAY_SECRET_KEY and SAFEPAY_WEBHOOK_SECRET from the same sandbox. Restart the server. Safepay takes priority for new checkouts. Existing USD prices and the 20% table deposit stay unchanged. Live Safepay payments are disabled.

Choose Open Safepay and keep the restaurant tab open. Return there after testing. The backend checks the transaction directly with Safepay. If automatic checking times out, use Check payment status. A return URL alone never marks a payment paid. For a different local origin set SAFEPAY_RETURN_ORIGIN.

For confirmation when the customer closes the tab, configure a publicly reachable HTTPS endpoint ending in /api/payments/safepay/webhook in Safepay Developers. A remote webhook cannot reach localhost. Safepay refund requests, including booking conflicts, require manual handling in the merchant dashboard. The webhook can reconcile a fully refunded tracker.

## Stripe checkout

Clear SAFEPAY_ENVIRONMENT to select Stripe for new checkouts.


1. Open [Stripe sandbox API keys](https://dashboard.stripe.com/test/apikeys). Set `STRIPE_PUBLISHABLE_KEY` and `STRIPE_SECRET_KEY` in `noir-and-gold-backend/.env` using the matching sandbox keys. Keep secrets out of React, Git and chat.
2. Install the [Stripe CLI](https://docs.stripe.com/stripe-cli), run `stripe login`, then leave the listener running in a second terminal.

   ```powershell
   stripe listen --events payment_intent.succeeded,charge.refunded,refund.updated --forward-to http://127.0.0.1:3002/api/payments/webhook
   ```

3. Set `STRIPE_WEBHOOK_SECRET` in the backend .env to the listener's signing secret. Restart the app with `npm start` from the project root.
4. Request an event as a member. After an administrator approves it, open Events and choose Pay deposit. Use a [Stripe test card](https://docs.stripe.com/testing) in test mode. The app confirms the event after verifying the signed payment notification. If confirmation is delayed, reopen Events to check its status.

Food orders charge the full discounted total. Online table reservations charge a deposit of 20% of the minimum spend. Pending checkouts are stored separately and do not reserve inventory. For Stripe, a signed payment webhook triggers a fresh price and availability check before the order or booking is confirmed. If the price or availability changed, the server requests a refund. Customer cancellations of confirmed tables require manual deposit review. Manual staff bookings remain separate.

Event approval does not contact Stripe. The customer starts payment after approval. Only the owner can edit or withdraw a request. Admins can approve or decline pending requests.

The server calculates the USD deposit and reuses its pending PaymentIntent. Without Stripe keys, local development keeps mock intents for backend tests and checkout cannot collect payments. For deployment use HTTPS, matching live keys and the signing secret from the deployed webhook endpoint. Keep sandbox and live databases separate.
