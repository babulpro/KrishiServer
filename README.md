# KrishiHaat Backend

KrishiHaat is a role-based farm-to-home harvest pre-order platform backend. It provides APIs for authentication, crop and harvest batch management, pre-orders, Stripe payment confirmation, admin controls, and a Gemini-powered harvest assistant.

## Live URLs

- Frontend: https://krishi-haat-phi.vercel.app
- Backend: https://krishi-server.vercel.app
- Health check: https://krishi-server.vercel.app/api/health

## Tech Stack

- **Runtime:** Node.js
- **Framework:** Express 5 + TypeScript
- **Database:** MongoDB + Mongoose
- **Auth:** BetterAuth (MongoDB adapter) + custom app JWT for protected APIs
- **Validation:** Zod
- **Payments:** Stripe Checkout + Stripe Webhook
- **AI:** Google Gemini (`@google/genai`)
- **Deployment:** Vercel (serverless function entry)

## Core Features

- BetterAuth email/password auth + Google social login (backend-handled)
- Password reset via emailed token link (Resend API, 30-minute expiry, sessions revoked)
- App JWT flow for protected APIs (`/api/auth-token`)
- Role-based access control: `user`, `operator`, `admin`
- Operator verification flow (admin verifies operators before batch management)
- Crop management (admin)
- Harvest batch management (public listing + operator CRUD/status/order views)
- Pre-order creation with server-side total calculation
- Stripe Checkout payment initialization
- Stripe webhook confirmation with signature verification
- Atomic no-oversell stock decrement after successful payment
- Payment history (buyer) and admin payment summary
- Gemini Harvest Assistant (buyer) using real open-batch data from DB

## Project Structure

```txt
src/
  app.ts                    # Express app, middleware, route mounting
  server.ts                 # Local/dev server entry
  config/                   # env, db, betterAuth, stripe, gemini config
  middlewares/              # auth/role guards, error handlers
  modules/
    auth/                   # BetterAuth handler + auth token endpoint
    user/                   # profile APIs
    admin/                  # admin user/batch/payment APIs
    crop/                   # crop APIs
    batch/                  # harvest batch APIs
    order/                  # order APIs
    payment/                # Stripe checkout/webhook/payment APIs
    ai/                     # Gemini harvest assistant API
  types/                    # Express type augmentation
  utils/                    # AppError, catchAsync, response helper
api/
  index.ts                  # Vercel serverless entrypoint
docs/
  ENV_SETUP_GUIDE.pdf       # Environment variable setup guide
  REQUIREMENT_ANALYSIS.md
  TECH_CHOICES.md
  TODO.md
```

## Getting Started (Local)

### 1. Clone and install

```bash
git clone <your-repo-url>
cd back-end
npm install
```

### 2. Create `.env`

Copy `.env.example` to `.env` and fill in real values.

```bash
cp .env.example .env
```

For detailed instructions on where to get each value, see:
- `.env.example`
- `docs/ENV_SETUP_GUIDE.pdf`

### 3. Run the server

```bash
npm run dev
```

Server runs on `http://localhost:5000` by default.

### 4. Build / typecheck

```bash
npm run typecheck
npm run build
npm start
```

## Environment Variables

```env
# App
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:3000

# Database
MONGODB_URI=

# BetterAuth
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=http://localhost:5000

# JWT (protected API middleware)
JWT_SECRET=
JWT_EXPIRES_IN=7d

# Stripe
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_SUCCESS_URL=
STRIPE_CANCEL_URL=
STRIPE_CURRENCY=bdt

# Google OAuth (BetterAuth)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Gemini (server-only)
GEMINI_API_KEY=

# Resend transactional email (password reset links)
RESEND_API_KEY=
# Optional. Defaults to "KrishiHaat <onboarding@resend.dev>" for Resend testing.
# For real users, use a verified domain sender e.g. KrishiHaat <no-reply@yourdomain.com>
EMAIL_FROM=
```

### Production (Vercel) frontend-related values

For the deployed frontend `https://krishi-haat-phi.vercel.app`, set:

```env
CLIENT_URL=https://krishi-haat-phi.vercel.app
BETTER_AUTH_URL=https://krishi-server.vercel.app
STRIPE_SUCCESS_URL=https://krishi-haat-phi.vercel.app/payment/success?session_id={CHECKOUT_SESSION_ID}
STRIPE_CANCEL_URL=https://krishi-haat-phi.vercel.app/payment/cancel
```

> After changing Vercel environment variables, redeploy the project.

## Auth Flow (Important)

This backend uses **two auth layers**:

1. **BetterAuth session** (cookie-based) for sign-up/sign-in/session/OAuth
2. **App JWT** for protected business APIs

### Typical Postman flow

1. Sign up or sign in using BetterAuth route (e.g. `POST /api/auth/sign-up/email` or `POST /api/auth/sign-in/email`).
2. Call `GET /api/auth-token` with the BetterAuth session cookie.
3. Copy returned `token`.
4. Send protected requests with header:

```http
Authorization: Bearer <JWT_TOKEN>
```

### Notes

- Use `http://localhost:5000` (not `127.0.0.1`) for local cookie-based BetterAuth testing.
- Google login is browser/OAuth redirect based (not a full Postman-only flow).
- Password reset is browser-based: frontend calls `POST /api/auth/request-password-reset`, the email link redirects through `GET /api/auth/reset-password/:token` to the frontend `/reset-password?token=...`, then the frontend calls `POST /api/auth/reset-password`.
- Admin users cannot self-register as admin. Promote a user manually in MongoDB (`role: "admin"`), then login and get a JWT.

## API Endpoints (Summary)

### Health
- `GET /api/health`

### Auth
- `ALL /api/auth/*` (BetterAuth handler: sign-up/sign-in/session/sign-out/callback etc.)
- `GET /api/auth-token` (returns app JWT from active BetterAuth session)
- `GET /api/auth/me-test` (JWT test route)

### Users
- `GET /api/users/me`
- `PATCH /api/users/me`

### Stats
- `GET /api/operator/stats` (operator)
- `GET /api/admin/stats` (admin)

### Admin
- `GET /api/admin/users?role=`
- `PATCH /api/admin/users/:id/verify`
- `GET /api/admin/batches?status=`
- `GET /api/admin/payments?status=`

### Crops
- `GET /api/crops`
- `POST /api/crops` (admin)
- `PATCH /api/crops/:id` (admin)
- `DELETE /api/crops/:id` (admin, soft delete)

### Batches
- `GET /api/batches` (public, filters/sort/pagination supported)
- `GET /api/batches/my` (operator)
- `GET /api/batches/:id` (public)
- `GET /api/batches/:id/orders` (operator, owner)
- `POST /api/batches` (verified operator)
- `PATCH /api/batches/:id` (verified operator, owner)
- `PATCH /api/batches/:id/status` (verified operator, owner)
- `DELETE /api/batches/:id` (verified operator, owner, safe delete)

### Orders
- `POST /api/orders` (buyer/user) — creates pending order and returns Stripe checkout URL
- `GET /api/orders/my` (buyer/user)

### Payments (Stripe)
- `POST /api/payments/webhook` (Stripe webhook, raw body + signature verification)
- `GET /api/payments/my` (buyer/user)

### AI (Gemini)
- `POST /api/ai/harvest-assistant` (user, operator, admin)

## Stripe Payment Flow

1. Buyer creates an order (`POST /api/orders`).
2. Server validates batch/stock and calculates total server-side.
3. Server creates Stripe Checkout Session and returns `checkoutUrl`.
4. Stripe sends webhook to `POST /api/payments/webhook`.
5. Server verifies webhook signature and confirms payment idempotently.
6. Batch stock is decremented atomically (no oversell).

### Local webhook testing (Stripe CLI)

```bash
stripe login
stripe listen --forward-to localhost:5000/api/payments/webhook
```

Copy the printed `whsec_...` into `STRIPE_WEBHOOK_SECRET` and restart the server.

## Deployment (Vercel)

This repo includes:
- `api/index.ts` — Vercel serverless handler that boots Express
- `vercel.json` — rewrite routing to `/api`

### Vercel setup checklist

- Set all environment variables in Vercel Project Settings
- Use production URLs for `CLIENT_URL`, `BETTER_AUTH_URL`, Stripe success/cancel URLs
- Redeploy after env changes
- Configure MongoDB Atlas network access for Vercel
- Add Google OAuth redirect URI:
  - `https://krishi-server.vercel.app/api/auth/callback/google`
- Add Stripe webhook endpoint:
  - `https://krishi-server.vercel.app/api/payments/webhook`
- Use the Stripe Dashboard webhook signing secret (`whsec_...`) in Vercel

## Scripts

- `npm run dev` — start dev server with `tsx watch`
- `npm run typecheck` — TypeScript type check
- `npm run build` — compile TypeScript to `dist/`
- `npm start` — run compiled server (`dist/src/server.js`)

## Notes

- This project uses **Stripe** for payments (instead of SSLCommerz) by implementation decision.
- `.env` is ignored by git; do not commit secrets.
- CORS is configured from `CLIENT_URL` (comma-separated origins supported).
- The Stripe webhook route is mounted before `express.json()` to support raw-body signature verification.
