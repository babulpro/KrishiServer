# KrishiHaat Backend — Step-by-Step TODO

> Scope: **Backend server only** (`F:\ass10\back-end`).  
> Rule: complete tasks in small steps. Mark `[x]` only when done and verified. Move to next task only when requested.

---

## Phase 0 — Planning (Done)
- [x] Inspect current project structure.
- [x] Read and analyze backend requirements.
- [x] Create `docs/REQUIREMENT_ANALYSIS.md`.
- [x] Create `docs/TECH_CHOICES.md` (Express + TypeScript + MongoDB + Mongoose + BetterAuth).

### Current verified milestone
- [x] `.env` is loaded successfully (env injected from `.env`).
- [x] MongoDB Atlas connects successfully through Mongoose.
- [x] `GET /api/health` worked with Postman before BetterAuth credential checks were added.
- [x] `npm run typecheck` and `npm run build` pass after BetterAuth + Google provider code.
- [x] `npm run typecheck` and `npm run build` pass after custom JWT + role middleware code.
- [ ] Fill real `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `JWT_SECRET` in `.env` before the next runtime test.
- [ ] Runtime-test Gmail login in a browser after env values are filled.

---

## Phase 1 — Project Foundation
- [x] Initialize project structure for modular Express + TS.
  - [x] Create `src/` base folders used so far: `config/`, `middlewares/`, `utils/`.
  - [x] Create `src/modules/` (user model added); `src/types/` still pending.
  - [x] Add `src/app.ts` (Express app setup) and `src/server.ts` (bootstrap).
- [x] Install runtime dependencies.
  - [x] `express mongoose mongodb better-auth dotenv cors jsonwebtoken zod sslcommerz-lts @google/genai`
  - [x] `helmet` intentionally not installed/used (kept simple).
- [x] Install dev dependencies.
  - [x] `typescript tsx @types/node @types/express @types/cors @types/jsonwebtoken`
  - [ ] (Optional) `morgan @types/morgan` not installed.
- [x] Add TypeScript config (`tsconfig.json`) for Node/ESM backend.
- [x] Add scripts in `package.json`.
  - [x] `dev` (tsx watch), `build` (tsc), `start` (node dist), `typecheck`.
- [x] Add `.gitignore` (node_modules, dist, .env, logs).
- [x] Add `.env.example` with all required keys (no secrets).
- [x] Add local `.env` with placeholders; real MongoDB Atlas URI added locally by developer.
- [x] Verify: server starts and responds on a health route.

## Phase 2 — Config, DB & App Basics
- [x] Create env config loader/validator (`src/config/env.ts`) using dotenv + zod.
- [x] Create MongoDB connection (`src/config/db.ts`) with Mongoose.
- [x] Add base Express middlewares in `app.ts`.
  - [x] `express.json()`, `cors()` allowlist from env.
  - [x] `helmet()` intentionally not used.
  - [ ] Request logger in dev (optional, not added).
- [x] Add health/root route (`GET /api/health`).
- [x] Add global not-found middleware (404 JSON).
- [x] Add global error handler middleware (consistent error response).
- [x] Add utility helpers.
  - [x] `catchAsync` / async handler.
  - [x] `AppError` (statusCode + message).
  - [x] `sendResponse` helper (optional, consistent API shape).
- [x] Verify: DB connects and health route works via `npm run dev` + Postman.
- [ ] Verify 404/error response format in Postman.

## Phase 3 — Auth Foundation (BetterAuth + JWT + RBAC)
- [x] Decide auth placement: BetterAuth runs on the **backend**; frontend will use BetterAuth client only.
- [x] Configure BetterAuth with MongoDB adapter.
  - [x] Add `additionalFields`: `role`, `phone`, `district`, `address`, `farmName`, `isVerified`.
  - [x] Defaults: `role='user'`, `isVerified=false`.
  - [x] Add trusted origins from env (local + production client).
  - [x] Enable email/password auth.
  - [x] Add Google social provider config using env credentials.
- [x] Mount BetterAuth handler in Express at `/api/auth/*splat`.
  - [x] Inline mount replaced by dedicated `src/modules/auth/auth.route.ts`.
- [x] Add `src/config/betterAuth.ts`.
- [x] Add `src/modules/user/user.model.ts` mapped to BetterAuth `user` collection.
- [x] Add Google env placeholders to `.env` and `.env.example`.
- [x] Add Google env keys to `src/config/env.ts`.
- [x] Define auth contract for protected API routes.
  - [x] Use a custom app JWT signed with `JWT_SECRET`, obtained from `GET /api/auth-token` after BetterAuth login.
  - [x] Implement `verifyToken` middleware (reads `Authorization: Bearer <token>`).
  - [x] On missing/invalid token return `401 Unauthorized`.
  - [x] Add temporary protected route `GET /api/auth/me-test`.
- [x] Implement role middlewares.
  - [x] `verifyUser` (role `user`).
  - [x] `verifyOperator` (role `operator`).
  - [x] `verifyVerifiedOperator` (role `operator` + `isVerified=true`) for batch create/update.
  - [x] `verifyAdmin` (role `admin`).
  - [x] Wrong role/verification returns `403 Forbidden`.
- [x] Add `src/types/express.d.ts` for `req.user` typing.
- [x] Ensure server-side role normalization: anything except `operator` is stored as `user`; admin cannot self-register.
- [ ] Verify Gmail login runtime in browser after real env values are filled.
- [ ] Verify: protected route rejects no token (401) and wrong role (403).

## Phase 4 — User/Profile/Admin User Management
- [x] Create user module (route/controller/service/validation) for app-specific user endpoints.
- [x] `GET /api/users/me` — returns logged-in user profile by token email.
- [x] `PATCH /api/users/me` — updates profile (name, image, phone, district, address, farmName).
  - [x] Email and role are not updatable (strict schema blocks unknown fields).
  - [x] Ownership uses `req.user.email` from token (never body/query email).
- [x] Admin: `GET /api/admin/users` — list users (supports `?role=` filter).
- [x] Admin: `PATCH /api/admin/users/:id/verify` — verify/unverify operator.
- [ ] Verify in Postman: profile read/update works; admin can verify operator; non-admin blocked.

## Phase 5 — Crop Module (`modules/crop`)
- [x] Create crop model (`crops`).
  - [x] Fields: name(unique), category(enum), image, season, description, isActive(default true), timestamps.
  - [x] Category enum: `Fruit | Vegetable | Rice & Grain | Fish | Honey & Dairy | Spice`.
- [x] Create crop routes/controller/service/validation.
- [x] Public: `GET /api/crops` (active crops by default; supports `category` and `isActive` query).
- [x] Admin: `POST /api/crops` create crop.
- [x] Admin: `PATCH /api/crops/:id` update crop.
- [x] Admin: `DELETE /api/crops/:id` soft-deactivates crop (`isActive:false`) to keep batch/order refs safe.
- [x] Admin: activate/deactivate crop via `PATCH /api/crops/:id` (`isActive`).
- [ ] Verify in Postman: public can list crops; only admin can mutate; duplicate name returns 409.

## Phase 6 — Batch Module (`modules/batch`)
- [ ] Create batch model (`batches`) with required fields and enums.
  - [ ] Status enum: `open | dispatched | delivered | cancelled`.
  - [ ] Refs/snapshots: cropId, cropName, category, operatorName/email/farmName.
- [ ] Public: `GET /api/batches` list open batches.
  - [ ] Server-side search by `search` (title or cropName).
  - [ ] Filters: `category`, `district`.
  - [ ] Sort: `price-asc`, `price-desc`, `harvest-soonest`.
  - [ ] Pagination: `page`, `limit` (default 9), return `{ batches, total, page, totalPages }`.
  - [ ] Use MongoDB query/sort/skip/limit (no client filtering).
- [ ] Public: `GET /api/batches/:id` batch details (404 if missing).
- [ ] Operator (verified): `POST /api/batches` create batch.
  - [ ] Only from active crop.
  - [ ] Set `status='open'`, `availableKg=totalKg`.
  - [ ] Copy crop/operator snapshot fields from DB/session (not trusted client).
- [ ] Operator: `GET /api/operator/batches` (or equivalent) list own batches.
- [ ] Operator: `PATCH /api/batches/:id` edit own batch (only while open).
  - [ ] `totalKg` cannot go below kg already sold.
- [ ] Operator: `DELETE /api/batches/:id` delete own batch only if no confirmed orders.
- [ ] Operator: `PATCH /api/batches/:id/status` status transition.
  - [ ] `open -> dispatched`: confirmed orders -> `dispatched`.
  - [ ] `open -> cancelled`: confirmed orders -> `cancelled`, `paymentStatus -> refund_pending`.
  - [ ] `dispatched -> delivered`: dispatched orders -> `delivered`.
  - [ ] Reject all other transitions; `delivered/cancelled` final.
- [ ] Operator: `GET /api/batches/:id/orders` buyer list for own batch.
  - [ ] Include summary: total orders, total kg sold, kg left, revenue for batch.
- [ ] Admin: `GET /api/admin/batches` list all batches (status filter).
- [ ] Verify: listing/search/filter/sort/pagination works; ownership and status rules enforced.

## Phase 7 — Order Module (`modules/order`)
- [ ] Create order model (`orders`) with required fields/enums.
  - [ ] Status: `pending|confirmed|dispatched|delivered|failed|cancelled`.
  - [ ] PaymentStatus: `unpaid|paid|refund_pending`.
  - [ ] Unique `tranId`.
- [ ] `POST /api/orders` (or `/api/payment/init`) — buyer creates pre-order + starts payment.
  - [ ] Auth: `verifyToken`, `verifyUser` (buyer only).
  - [ ] Validate batch exists, is open, harvestDate not passed, has available kg.
  - [ ] Validate `quantityKg`: integer, >= `minOrderKg`, <= `availableKg`.
  - [ ] Calculate `totalAmount` on server only.
  - [ ] Snapshot batch/buyer/operator fields at order time.
  - [ ] Create order as `pending/unpaid` with unique `tranId`.
  - [ ] Initiate SSLCommerz and return `GatewayPageURL`.
- [ ] `GET /api/orders/my` — buyer own orders (status filter support).
- [ ] Operator/Admin order access as needed by dashboard flows (operator sees own batch orders; admin sees as required).
- [ ] Verify: invalid quantity/date/closed batch rejected; totals computed server-side.

## Phase 8 — Payment Module (`modules/payment`) — SSLCommerz
- [ ] Create payment model (`payments`) with required fields/enums.
  - [ ] Status: `VALID|FAILED|CANCELLED`.
- [ ] Configure SSLCommerz sandbox client/service from env.
- [ ] Implement init payment flow (called by order creation).
  - [ ] Send server-calculated amount, `currency='BDT'`, `tran_id`, buyer details.
  - [ ] Use deployed/env callback URLs: `success_url`, `fail_url`, `cancel_url`.
- [ ] Implement success callback route (SSLCommerz POST).
  - [ ] Validate payment with SSLCommerz Validation API using `val_id`.
  - [ ] Verify `tran_id` and amount match stored order.
  - [ ] If VALID: mark order `confirmed/paid`.
  - [ ] Save VALID payment record (valId, cardType, amount, emails, cropName).
  - [ ] Decrease batch `availableKg` atomically only after validation.
  - [ ] Redirect to client `/payment/success` with safe query params.
- [ ] Implement fail callback route.
  - [ ] Mark order `failed`, save FAILED payment record, redirect to client `/payment/fail`.
- [ ] Implement cancel callback route.
  - [ ] Mark order `failed` (or cancelled per flow) and save CANCELLED payment record, redirect to client `/payment/cancel`.
- [ ] Implement no-oversell protection (Challenge 4).
  - [ ] Use atomic conditional update: `{ _id, status:'open', availableKg: { $gte: quantityKg } }` with `$inc`.
  - [ ] If update returns `null`: do NOT confirm sale; mark order `cancelled` + `paymentStatus='refund_pending'`; keep VALID payment record; redirect with sold-out/refund-pending message.
- [ ] Make callback handling idempotent-safe (avoid double-confirm/double-decrement).
- [ ] `GET /api/payments/my` — buyer own payment history.
- [ ] Admin: `GET /api/admin/payments` (or `/api/admin/transactions`) with status filter and total valid revenue.
- [ ] Verify: sandbox success/fail/cancel works; no oversell; amount/tranId mismatch rejected.

## Phase 9 — AI Module (`modules/ai`) — Gemini
- [ ] Create AI module (`route/controller/service`) isolated from other features.
- [ ] Add Gemini config using `GEMINI_API_KEY` from env (server-only).
- [ ] Implement one useful KrishiHaat AI feature (choose one).
  - [ ] Option A: Harvest Assistant chatbot (buyer) recommends open batches from DB.
  - [ ] Option B: Batch description writer (operator).
  - [ ] Option C: Storage/recipe tips by crop (buyer).
  - [ ] Option D: AI price suggestion (operator).
- [ ] Add clear system instruction (KrishiHaat-focused, on-topic, safe).
- [ ] Include relevant DB context in prompt (open batches/crops/batch details as needed).
- [ ] Protect endpoint with auth middleware as appropriate (`verifyToken`, role check).
- [ ] Return friendly error messages for Gemini/quota/timeout failures.
- [ ] Verify: endpoint works, no API key exposed, response is platform-specific.

## Phase 10 — Stats, Aggregation & Dashboard Support
- [ ] Operator stats endpoint: `GET /api/operator/stats` (`verifyToken`, `verifyOperator`).
  - [ ] Total batches, open batches, total kg sold, total revenue (valid payments for operator batches).
  - [ ] Use MongoDB aggregation (`$match`, `$group`, `$sum`).
- [ ] Admin stats endpoint: `GET /api/admin/stats` (`verifyToken`, `verifyAdmin`).
  - [ ] Total users, total operators, pending-verification operator count, total batches, total revenue.
  - [ ] One chart-ready aggregation (revenue by crop category or orders per month).
- [ ] Admin transactions summary (total valid revenue above table data support).
- [ ] Verify: stats match seeded/test data and only authorized roles can access.

## Phase 11 — Seed Data, Hardening & Deployment
- [ ] Add seed script/data for demo completeness.
  - [ ] >= 8 crops.
  - [ ] >= 2 verified operators.
  - [ ] >= 10 batches (mix: open, sold out, dispatched, delivered).
  - [ ] A few paid orders and payment records.
- [ ] Harden validation and security.
  - [ ] Zod validation for body/query/params on key routes.
  - [ ] Centralize HTTP status/error messages.
  - [ ] Ensure no secrets/stack traces leak in production.
- [ ] CORS and auth origins.
  - [ ] CORS allowlist includes local + deployed client URL.
  - [ ] BetterAuth trusted origins include deployed client.
- [ ] Payment deployment checks.
  - [ ] SSLCommerz success/fail/cancel URLs point to deployed server (env-driven).
- [ ] Final API smoke tests (local).
  - [ ] Public batch list/detail.
  - [ ] Auth + role guards (401/403).
  - [ ] Crop/batch/order/payment flows.
  - [ ] AI endpoint.
  - [ ] Admin/operator stats.
- [ ] Prepare backend README content (for final project README).
  - [ ] Setup/env vars, run scripts, API overview, deployment notes, test accounts note.
- [ ] Deployment.
  - [ ] Deploy server.
  - [ ] Set production env vars.
  - [ ] Confirm no CORS/404/504 on key routes.
- [ ] Git hygiene.
  - [ ] Make 12+ meaningful server commits with descriptive messages.

---

## Cross-Cutting Acceptance Checklist
- [ ] Modular structure: each feature has route/controller/service/model.
- [ ] 5 collections implemented: `users`, `crops`, `batches`, `orders`, `payments`.
- [ ] Server-side business rules enforced (never trust client).
- [ ] JWT + role middlewares implemented (`verifyToken`, `verifyUser`, `verifyOperator`, `verifyAdmin`).
- [ ] Ownership filtering uses token email.
- [ ] Batches endpoint supports server-side search/filter/sort/pagination.
- [ ] SSLCommerz sandbox validates payments before confirming.
- [ ] No overselling (atomic conditional stock decrement).
- [ ] AI uses Gemini on server only with DB context.
- [ ] Aggregation used for operator/admin stats.
- [x] Secrets are kept in `.env`; `.env.example` provided (actual values filled as modules are implemented).
- [ ] Deployed server stable (CORS/callback URLs configured).
