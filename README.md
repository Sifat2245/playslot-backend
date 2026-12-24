# PlaySlot · Backend

[API health](https://ps.sifatbuilds.dev/health) · [Live app](https://playslot.sifatbuilds.dev/) · [Frontend repository](https://github.com/Sifat2245/PlaySlot)

PlaySlot coordinates turf reservations made online and by phone. Both channels use one PostgreSQL schedule so a player checking out and an owner taking a call cannot reserve the same slot twice.

## Try the demo

Open [Log in](https://playslot.sifatbuilds.dev/login), select a role to fill both fields, then click **Log in**. You can also enter the credentials manually.

| Role | Email | Password | Dashboard |
| --- | --- | --- | --- |
| Player | `player@playslot.example` | `12345678` | `/dashboard/player` |
| Admin | `admin@playslot.example` | `12345678` | `/dashboard/admin` |
| Owner | `owner@playslot.example` | `12345678` | `/dashboard/owner` |

> These shared accounts have working permissions. The admin can change roles and block users. Use a dedicated demo database and Stripe test mode. Keep personal data out of the demo. Remove the shortcuts and revoke these accounts before accepting real customers.

## API and permissions

The deployed API base is `https://ps.sifatbuilds.dev/api/v1`. Paths below are relative to that base.

| Route group | Access | Responsibilities |
| --- | --- | --- |
| `/auth` | Public entry points and authenticated account actions | Register, log in, log out, read or update a profile, change password and delete an account |
| `/turfs` | Public | Browse active venues, photos, details and availability |
| `/player` | Player | Personal overview, holds, bookings, Stripe Checkout and payment history |
| `/owner` | Owner | Manage owned turfs and slots, record phone bookings and offline payments, review earnings |
| `/admin` | Admin | Manage users and roles, block accounts, review venues and monitor all bookings and payments |
| `/payments/webhook` | Signed Stripe events | Reconcile completed and expired Checkout sessions |

Each dashboard supports `GET /api/v1/{role}/payments/:transaction/receipt` for PDF receipts. Players can download their own receipts, owners can download receipts for their turfs and admins can access all receipts. Owners and admins can append `export=csv` to their payments query to download all matching rows.

## Public turf directory

`GET /api/v1/turfs?area=Mirpur&time=open&sort=low&page=1&limit=6` requests the first six matching venues in ascending price order.

| Query | Meaning |
| --- | --- |
| `q`, `area` | Case-insensitive search across name and area, plus an exact area filter |
| `size`, `surface` | Comma-separated selections, matching any value within each filter |
| `amenities` | Comma-separated facilities that must all be present |
| `max`, `time` | Maximum hourly price in taka and availability at `HH:mm` Dhaka time or `open` for any future slot |
| `sort` | `low` or `high` for price, newest first by default |
| `page`, `limit` | Pages start at 1. Choose 2, 3, 6, 9 or 12 records per page. The default is 6. |

PostgreSQL filters and sorts before pagination. The response includes card summaries in `data` and `page`, `limit`, `total` and `totalPages` in `meta`. The directory gets its choices from `/turfs/options/filters`. The footer uses `/turfs/options/areas`. Full schedules are available on `/turfs/:slug`.

## Google sign-in

Create a Web application client in [Google Cloud](https://console.cloud.google.com/auth/clients). Add `http://localhost:3000` and `https://playslot.sifatbuilds.dev` to **Authorized JavaScript origins**. Add any other frontend origin you actually use, including its port. Set the same Web client ID in `GOOGLE_CLIENT_ID` on the API and `NEXT_PUBLIC_GOOGLE_CLIENT_ID` on the frontend before building. Restart local servers after editing environment files.

The [Google Identity Services button](https://developers.google.com/identity/gsi/web/guides/display-button) returns an ID token in the browser. The frontend posts it as `credential` to `POST /api/v1/auth/google`. Express [verifies the ID token](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token) and verified email, identifies the account by Google's subject ID and checks for an existing account. This popup flow needs no client secret or redirect URI.

On first Google sign-in, the API returns `requiresRole: true` and the verified email. Choosing Player or Turf Owner resubmits the credential with `role` set to `player` or `owner`. The server verifies the credential again before creating the account and session. Returning users retain their stored role. Existing password accounts must use their original sign-in method. Account deletion requires verification with the same Google account.

## Authentication

Registration accepts players and owners. Passwords are hashed with Argon2id. Login issues a signed JWT in the HttpOnly `playslot_session` cookie, keeping the token out of browser JavaScript. The cookie uses SameSite=Lax and Secure in production.

The `verifyToken` middleware checks the JWT, database session and account status, then attaches the user to the request. On role-restricted routes, `authorize` checks the current role against the allowed roles. Services scope private records to the signed-in user. Checking the session in PostgreSQL lets logout and account blocking revoke access before the token expires.

## Reservation design

A database transaction reserves the slot. A unique constraint on `(turfId, slotKey)` enforces one active reservation even when two requests arrive together. Releasing a hold clears its slot key and keeps the booking history.

- All slot times use Asia/Dhaka. The server calculates the amount from the slot duration and price.
- An unpaid player hold lasts up to five minutes and ends no later than the slot start.
- The API verifies Stripe payment details before confirming a booking. The return page alone cannot confirm payment.
- A verified late payment enters refund review. Automatic refunds are not implemented.
- Owners can record offline payments for direct bookings. Stripe payments are verified through the gateway.

## Run locally

The API uses Node.js, Express, TypeScript, PostgreSQL, Prisma, pg, JWT, Argon2 and Stripe. Use Node.js 22.12+, npm and a separate development database.

```sh
git clone https://github.com/Sifat2245/playslot-backend.git
cd playslot-backend
npm ci
cp .env.example .env
```

Configure `.env` before running migrations.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection URL |
| `JWT_SECRET` | Private random signing key of at least 32 characters |
| `JWT_EXPIRES_IN` | Session lifetime, default `1h` |
| `PORT` | Local port, default `5000` |
| `LOCAL_FRONTEND_URL`, `LOCAL_BACKEND_URL` | `http://localhost:3000` and `http://localhost:5000` |
| `PRODUCTION_FRONTEND_URL`, `PRODUCTION_BACKEND_URL` | `https://playslot.sifatbuilds.dev` and `https://ps.sifatbuilds.dev` |
| `STRIPE_SECRET_KEY` | Stripe test secret key for Checkout |
| `STRIPE_WEBHOOK_SECRET` | Signing secret for the matching webhook endpoint |

```sh
npm run db:validate
npx prisma migrate deploy
npm run db:generate
npm run dev
```

Check [local health](http://localhost:5000/health). This checks Express availability. Request [the turf directory](http://localhost:5000/api/v1/turfs) to exercise the database.

### Optional local seed

Run `npm run db:seed` on a fresh development database to create three accounts and two turfs. The seed generates random passwords and writes them to `../users.md` outside the repository. It refuses to overwrite an existing credentials file. The table above applies to the shared demo.

### Stripe setup

Register `https://ps.sifatbuilds.dev/api/v1/payments/webhook` for `checkout.session.completed` and `checkout.session.expired`. For local development, run the Stripe CLI in a second terminal.

```sh
stripe listen --forward-to localhost:5000/api/v1/payments/webhook
```

Use the local listener's signing secret for local development. Configure the deployed endpoint's secret separately.

## Deployment checks

Run `npm run lint`, `npm run typecheck`, `npm run db:validate` and `npm run build`. Apply reviewed migrations to the target database with `npx prisma migrate deploy`. Use `npm start` for a production Node server.

Keep database, JWT and Stripe secrets in the backend environment. Verify the deployed health endpoint, a signed-in dashboard reload and a full Stripe test checkout before sharing the demo.
