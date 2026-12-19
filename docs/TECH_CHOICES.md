# KrishiHaat Backend — Tech Choices

## 1. Decision Summary

| Area | Choice | Status | Why |
|---|---|---|---|
| Runtime | **Node.js (LTS)** | Use | Stable runtime for Express/Mongo ecosystem. |
| Language | **TypeScript** | Use | User is experienced; spec allows TS; safer refactors for modular backend. |
| Framework | **Express.js (v5)** | Use | Required by spec; stable, simple, matches course pattern. |
| Database | **MongoDB** | Use | Required by spec; fits document snapshots/aggregation. |
| ODM | **Mongoose** | Use | Required by spec; schema validation, models, aggregation, atomic updates (`findOneAndUpdate`) for no-oversell. |
| ORM (Prisma) | **Not used** | Skip | Good tool, but not required; adds friction with MongoDB/aggregation and conflicts with Mongoose-based spec. |
| Auth | **BetterAuth on the backend** (MongoDB adapter) | Use | Required by spec; runs in Express, handles auth/session/user storage and Google OAuth. Frontend only calls BetterAuth endpoints; secrets stay server-side. |
| API Auth Guard (challenge) | **Custom app JWT + `jsonwebtoken` middleware** | Use | BetterAuth owns login/session; `GET /api/auth-token` signs a server JWT with `JWT_SECRET`. Protected routes use `verifyToken` + role middlewares. |
| Env config | **dotenv** | Use | Load `.env` secrets (Mongo, BetterAuth, JWT, Stripe, Gemini). |
| Validation | **zod** | Use | Runtime request/env validation with strong TS types. |
| Payment | **Stripe** (`stripe` SDK) | Use | Stripe Checkout Session + webhook for server-side confirmation. |
| AI | **Google Gemini** via `@google/genai` | Use | Required by spec; server-only AI module. |
| HTTP security/middleware | **cors** only | Use | CORS allowlist for deployed frontend. `helmet` was intentionally removed to keep the server simple. |
| Logging (dev) | **morgan** | Optional | Simple request logs during development. |
| Password hashing | **Not added directly** | Skip | BetterAuth handles auth credentials. |

---

## 2. Recommended Packages

### Runtime dependencies
- `express` — web framework.
- `mongoose` — MongoDB ODM/models/validation/aggregation.
- `better-auth` — authentication + MongoDB adapter support.
- `mongodb` — MongoDB driver (used by BetterAuth MongoDB adapter / direct DB access when needed).
- `dotenv` — load environment variables.
- `cors` — CORS allowlist for local/deployed frontend.
- `jsonwebtoken` — JWT verification for `verifyToken` middleware.
- `zod` — schema validation (request/env).
- `stripe` — Stripe payment integration (Checkout Session + webhook verification).
- `@google/genai` — Gemini API SDK (server-only).

### Dev dependencies
- `typescript` — type checking/build.
- `tsx` — fast TS dev runner (watch mode).
- `@types/node`, `@types/express`, `@types/cors`, `@types/jsonwebtoken` — TypeScript types.
- (Optional) `@types/morgan`, `morgan` — request logging.

### Not needed now
- `prisma` / `@prisma/client` — conflicts with chosen Mongoose approach.
- `axios` — not required (Node fetch is available; Stripe SDK covers payment needs).
- `bcrypt` — BetterAuth manages credentials.
- Heavy logger/framework extras — keep backend small and clear.

---

## 3. Project Structure (Planned)

```txt
src/
  app.ts                 # express app, middlewares, routes
  server.ts              # bootstrap/start
  config/                # env, db, better-auth, stripe, gemini
  middlewares/           # verifyToken, verifyUser/Operator/Admin, error, validate
  modules/
    auth/                # BetterAuth route + app JWT service/controller
    crop/                # route, controller, service, model
    batch/
    order/
    payment/
    ai/
    user/ (or admin/user)
  utils/                 # ApiError, catchAsync, sendResponse, helpers
```

**Rule:** feature modules keep `route + controller + service + model` separation (Module 57 style).

---

## 4. Environment Variables (Planned)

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

# Google OAuth
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# JWT (Express middleware)
JWT_SECRET=
JWT_EXPIRES_IN=7d

# Stripe
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_SUCCESS_URL=
STRIPE_CANCEL_URL=
STRIPE_CURRENCY=bdt

# Gemini (server-only)
GEMINI_API_KEY=
```

> Notes: Use deployed/public URLs for Stripe success/cancel redirects. Stripe webhook must use the raw request body for signature verification. Never expose `GEMINI_API_KEY` or `STRIPE_SECRET_KEY` to client.

---

## 5. Key Technical Decisions / Notes

- **BetterAuth placement:** BetterAuth runs on the Express backend; the Next.js frontend uses only the BetterAuth client. Google client secret and BetterAuth secret never go to the client.
- **BetterAuth route:** mounted through `src/modules/auth/auth.route.ts` at `/api/auth/*splat`; specific app routes are declared before the wildcard.
- **Custom app JWT:** `GET /api/auth-token` reads the BetterAuth session and signs a JWT with `JWT_SECRET`; `verifyToken` attaches `req.user` from that token.
- **Mongoose over native driver:** use Mongoose for app models; native `mongodb` driver is used by BetterAuth adapter.
- **Mongoose over Prisma:** Prisma is viable in general, but Mongoose is the better fit here due to spec requirement, Mongo aggregation needs, and atomic stock updates.
- **Validation at boundary:** validate request body/query/params with Zod before service logic.
- **Business rules on server:** totals, role checks, ownership, status transitions, and payment verification never trusted from client.
- **No-oversell:** confirm payment stock decrement with atomic conditional update (`availableKg >= quantityKg`, `status: 'open'`).
- **AI isolation:** all Gemini calls inside `modules/ai`; key from env; DB context included where useful.
- **Keep it simple:** add only packages needed for current project scope.
