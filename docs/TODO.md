# KrishiHaat Backend — Step-by-Step TODO

> Scope: **Backend server only** (`F:\ass10\back-end`).  
> Rule: complete tasks in small steps. Mark `[x]` only when done and verified. Move to next task only when requested.

---

## Phase 0 — Planning (Done)
- [x] Inspect current project structure.
- [x] Read and analyze backend requirements.
- [x] Create `docs/REQUIREMENT_ANALYSIS.md`.
- [x] Create `docs/TECH_CHOICES.md` (Express + TypeScript + MongoDB + Mongoose + BetterAuth).

---

## Phase 1 — Project Foundation
- [ ] Initialize project structure for modular Express + TS.
  - [ ] Create `src/` base folders: `config/`, `middlewares/`, `modules/`, `utils/`, `types/` (if needed).
  - [ ] Add `src/app.ts` (Express app setup) and `src/server.ts` (bootstrap).
- [ ] Install runtime dependencies.
  - [ ] `express mongoose mongodb better-auth dotenv cors helmet jsonwebtoken zod sslcommerz-lts @google/genai`
- [ ] Install dev dependencies.
  - [ ] `typescript tsx @types/node @types/express @types/cors @types/jsonwebtoken`
  - [ ] (Optional) `morgan @types/morgan`
- [ ] Add TypeScript config (`tsconfig.json`) for Node/ESM backend.
- [ ] Add scripts in `package.json`.
  - [ ] `dev` (tsx watch), `build` (tsc), `start` (node dist), `typecheck`.
- [ ] Add `.gitignore` (node_modules, dist, .env, logs).
- [ ] Add `.env.example` with all required keys (no secrets).
- [ ] Verify: server starts and responds on a health route.

## Phase 2 — Config, DB & App Basics
- [ ] Create env config loader/validator (`src/config/env.ts`) using dotenv + zod.
- [ ] Create MongoDB connection (`src/config/db.ts`) with Mongoose.
- [ ] Add base Express middlewares in `app.ts`.
  - [ ] `express.json()`, `cors()` (allowlist from env), `helmet()`.
  - [ ] Request logger in dev (optional).
- [ ] Add health/root route (`GET /` or `GET /api/health`).
- [ ] Add global not-found middleware (404 JSON).
- [ ] Add global error handler middleware (consistent error response).
- [ ] Add utility helpers.
  - [ ] `catchAsync` / async handler.
  - [ ] `AppError` (statusCode + message).
  - [ ] `sendResponse` helper (optional, consistent API shape).
- [ ] Verify: DB connects, health route works, 404/error format works.

## Phase 3 — Auth Foundation (BetterAuth + JWT + RBAC)
- [ ] Configure BetterAuth with MongoDB adapter.
  - [ ] Add `additionalFields`: `role`, `phone`, `district`, `address`, `farmName`, `isVerified`.
  - [ ] Defaults: `role='user'`, `isVerified=false`.
  - [ ] Add trusted origins from env (local + production client).
- [ ] Mount BetterAuth handler in Express (per BetterAuth Express integration).
- [ ] Define auth contract for protected API routes.
  - [ ] Confirm how JWT/token is obtained by client after login.
  - [ ] Implement `verifyToken` middleware (reads `Authorization: Bearer <token>`).
  - [ ] On missing/invalid token return `401 Unauthorized`.
- [ ] Implement role middlewares.
  - [ ] `verifyUser` (role `user`).
  - [ ] `verifyOperator` (role `operator`; checks `isVerified` where required).
  - [ ] `verifyAdmin` (role `admin`).
  - [ ] Wrong role/verification => `403 Forbidden`.
- [ ] Ensure role safety rule: registration role can only be `user` or `operator` (server-side).
- [ ] Add user model/access strategy for BetterAuth `user` collection (for role/verification/profile queries).
- [ ] Verify: protected route rejects no token (401) and wrong role (403).

## Phase 4 — User/Profile/Admin User Management
- [ ] Create user module (route/controller/service) for app-specific user endpoints.
- [ ] `GET /api/users/me` (or profile endpoint) — return logged-in user profile.
- [ ] `PATCH /api/users/me` — update profile (name, image, phone, district, address; operator can update farmName).
  - [ ] Email and role must remain read-only.
- [ ] Admin: `GET /api/admin/users` — list users (support role filter).
- [ ] Admin: `PATCH /api/admin/users/:id/verify` — verify/unverify operator.
- [ ] Ensure ownership uses `req.user.email` from token (never body/query email).
- [ ] Verify: profile update works; admin can verify operator; non-admin blocked.

## Phase 5 — Crop Module (`modules/crop`)
- [ ] Create crop model (`crops`).
  - [ ] Fields: name(unique), category(enum), image, season, description, isActive(default true), createdAt.
  - [ ] Category enum: `Fruit | Vegetable | Rice & Grain | Fish | Honey & Dairy | Spice`.
- [ ] Create crop routes/controller/service.
- [ ] Public: `GET /api/crops` (active crops; support optional filters if needed).
- [ ] Admin: `POST /api/crops` create crop.
- [ ] Admin: `PATCH /api/crops/:id` update crop.
- [ ] Admin: `DELETE /api/crops/:id` delete crop only if no batch uses it.
  - [ ] If used by batch, return clear error; suggest deactivate.
- [ ] Admin: activate/deactivate crop (`isActive` toggle via patch).
- [ ] Verify: CRUD works, unique name enforced, used crop cannot be deleted.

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
- [ ] All secrets in `.env`; `.env.example` provided.
- [ ] Deployed server stable (CORS/callback URLs configured).
