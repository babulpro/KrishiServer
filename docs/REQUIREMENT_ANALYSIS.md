# KrishiHaat Backend — Requirement Analysis

## 1. Project Summary

**Project:** KrishiHaat (Farm-to-Home Harvest Pre-Order Platform)  
**Scope of this document:** **Backend server only** (Node.js + Express + MongoDB/Mongoose).

KrishiHaat is a role-based platform where verified farmer groups (Operators) post upcoming harvest batches, and Buyers (Users) pre-order produce by kilogram and pay online via SSLCommerz. An Admin manages master crop data, verifies operators, and monitors platform analytics. A server-side AI assistant (Google Gemini) supports platform-specific workflows.

This backend is responsible for API design, business rules, data integrity, authentication/authorization enforcement, payment verification, AI orchestration, and deployment-safe configuration.

---

## 2. Goals (Backend)

- Provide a secure, modular REST API for the KrishiHaat frontend.
- Enforce role-based access and business rules on the server (never trust client input).
- Maintain consistent domain data across 5 core collections.
- Integrate SSLCommerz sandbox payments with server-side validation and safe order/batch state transitions.
- Prevent overselling under concurrent payment confirmations.
- Provide AI endpoints that keep the Gemini API key server-only and return platform-relevant responses.
- Deliver production-ready behavior (CORS, env config, stable routes, clear errors).

### Out of Scope (Backend)
- Frontend UI/layout/animations (Next.js pages, components, styling).
- Client-side form rendering/toasts (except defining API contracts/error shapes they consume).
- Storing Gemini keys or calling Gemini directly from the client.

---

## 3. Stakeholders & Roles

| Role | Description | Backend responsibilities |
|---|---|---|
| **User (Buyer)** | Browses batches, places pre-orders, pays, tracks orders | Can create orders, view own orders/payments, use buyer-facing AI features |
| **Operator (Farmer group)** | Manages harvest batches and fulfilment | Must be verified to create/manage batches; can view own batches/orders/stats |
| **Admin** | Platform administrator | Manages crops/users, verifies operators, monitors batches/transactions/analytics |

**Role values:** `user | operator | admin` (default: `user`).  
**Operator verification:** `isVerified` defaults to `false`; Admin sets `true`. Only verified operators may create/manage batches.

---

## 4. Technical Constraints & Standards

- **Runtime/Framework:** Node.js, Express.js.
- **Database:** MongoDB with Mongoose.
- **Language:** JavaScript (ESM). TypeScript optional only if safely adopted; default to JS for consistency with current repo.
- **Architecture:** Modular pattern (Module 57 style). Feature-based modules, each with its own:
  - `*.route.js` (route definitions)
  - `*.controller.js` (HTTP/request handling)
  - `*.service.js` (business logic/data access)
  - `*.model.js` (Mongoose schema/model)
- **Suggested modules:** `modules/crop`, `modules/batch`, `modules/order`, `modules/payment`, `modules/ai` (+ supporting `modules/user`/`modules/auth`/`modules/admin` or shared middleware/config as needed).
- **Auth:** BetterAuth with MongoDB adapter for user/session storage; JWT token verification middlewares for protected Express APIs (per Module 62 challenge requirements).
- **Payment:** SSLCommerz sandbox mode.
- **AI:** Google Gemini API, server-side only, in `modules/ai`.
- **Config/Security:** Secrets in `.env` (MongoDB, BetterAuth, JWT, SSLCommerz, Gemini). No secrets committed.
- **Deployment:** No CORS/404/504 errors; SSLCommerz `success_url`/`fail_url`/`cancel_url` must point to deployed server; production domain added to BetterAuth trusted origins and server CORS allowed origins.

---

## 5. Domain Model (5 Core Collections)

> BetterAuth's MongoDB adapter stores users in its own `user` collection and auto-creates `session`, `account`, and `verification` collections. Treat BetterAuth's `user` collection as **`users`** and extend with required fields. Auto-created auth collections are **not** counted in the 5.

### 5.1 Collection Overview

| Collection | Created / Updated By | Primary Purpose |
|---|---|---|
| `users` | BetterAuth register / profile update / Admin | Accounts, roles, profile, operator verification |
| `crops` | Admin (CRUD) | Master crop list used by batches |
| `batches` | Verified Operator | One upcoming harvest listing with capacity/price/status |
| `orders` | User (create) + system/operator status flow | Buyer pre-order for N kg of a batch |
| `payments` | SSLCommerz payment flow | Transaction records (VALID/FAILED/CANCELLED) |

### 5.2 Key Fields (Required)

#### `users`
- `_id` (ObjectId)
- `name`, `email`, `image` (string; image hosted via ImgBB/other)
- `role`: `'user' | 'operator' | 'admin'` (default `user`)
- `phone`, `district` (64 districts of Bangladesh), `address`
- `farmName` (operators only)
- `isVerified` (operators only; default `false`)
- `createdAt` (Date)

#### `crops`
- `_id`, `name` (unique), `category` (`Fruit | Vegetable | Rice & Grain | Fish | Honey & Dairy | Spice`)
- `image`, `season`, `description`
- `isActive` (default `true`; inactive crops cannot be used for new batches)
- `createdAt`

#### `batches`
- `_id`, `cropId` (ref `crops`)
- `cropName`, `category` (copied from crop)
- `title`, `description`, `image`, `district`
- `harvestDate` (Date; orders close on this date)
- `totalKg` (Number), `availableKg` (Number; starts = `totalKg`, decreases only after validated payment)
- `pricePerKg`, `minOrderKg`, `deliveryCharge` (BDT)
- `status`: `'open' | 'dispatched' | 'delivered' | 'cancelled'` (default `open`)
- `operatorName`, `operatorEmail`, `farmName` (copied from operator session/profile)
- `createdAt`

#### `orders`
- `_id`, `batchId` (ref `batches`)
- Snapshot: `batchTitle`, `cropName`, `image`, `harvestDate`, `operatorEmail`, `farmName`
- Buyer snapshot: `buyerName`, `buyerEmail`, `buyerPhone`, `deliveryAddress`, `deliveryDistrict`
- `quantityKg` (whole number)
- `pricePerKg`, `deliveryCharge` (copied at order time)
- `totalAmount` = `quantityKg * pricePerKg + deliveryCharge` (**calculated on server**)
- `status`: `'pending' | 'confirmed' | 'dispatched' | 'delivered' | 'failed' | 'cancelled'` (default `pending`)
- `paymentStatus`: `'unpaid' | 'paid' | 'refund_pending'` (default `unpaid`)
- `tranId` (unique, sent to SSLCommerz)
- `createdAt`

#### `payments`
- `_id`, `orderId`, `batchId`
- `tranId` (same as order), `valId` (valid payments only)
- `amount` (BDT), `currency` (`BDT`)
- `status`: `'VALID' | 'FAILED' | 'CANCELLED'`
- `cardType` (SSLCommerz method, e.g. bKash/VISA)
- `buyerEmail`, `operatorEmail`, `cropName`
- `createdAt`

### 5.3 Relationships

- `crops` 1 → N `batches` (`batches.cropId`)
- `users(operator)` 1 → N `batches` (`batches.operatorEmail`)
- `batches` 1 → N `orders` (`orders.batchId`)
- `users(buyer)` 1 → N `orders` (`orders.buyerEmail`)
- `orders` 1 → N `payments` (`payments.orderId` / `tranId`) to support failed attempt then valid attempt

---

## 6. Functional Requirements (Backend)

### 6.1 Auth, Users & Role Enforcement
- Configure BetterAuth with MongoDB adapter and additional fields: `role`, `phone`, `district`, `address`, `farmName`, `isVerified`.
- Enforce server-side role assignment: only `user` or `operator` accepted on registration; any other value is stored as `user`. `admin` cannot self-register.
- Support profile read/update for logged-in users (name/photo/phone/district/address; operator may update `farmName`; email/role read-only).
- Provide role-aware user/admin endpoints for listing users, filtering by role, and verifying/unverifying operators.
- **JWT middlewares (Challenge 2):**
  - `verifyToken`: validates token, attaches identity (e.g., `req.user.email`).
  - `verifyUser`, `verifyOperator`, `verifyAdmin`: role checks; operator batch-create/update also requires `isVerified === true`.
  - No/invalid token → `401 Unauthorized`; wrong role/verification → `403 Forbidden`.
- **Data ownership rule:** always filter by `req.user.email` from token; never trust email from URL/body for ownership.

### 6.2 Crops Module (`modules/crop`)
- Admin CRUD for crops.
- Public/user-facing read endpoints for active crops (for batch creation dropdown / listing as needed).
- Validate category enum and unique crop name.
- Business rules:
  - Inactive crops cannot be used for new batches.
  - Crop used by any batch cannot be deleted; only deactivated (return clear error).

### 6.3 Batches Module (`modules/batch`)
- Public endpoints:
  - List open batches (supports search/filter/sort/pagination; default open/available for public listing).
  - Get batch details by ID (404-safe response for missing batch).
- Operator endpoints (verified operator only):
  - Create batch from active crop; set `status='open'`, `availableKg=totalKg`; copy crop/operator snapshot fields.
  - List own batches.
  - Get buyer/order list for own batch (with summary: total orders, total kg sold, kg left, revenue).
  - Edit batch only while `open`; `totalKg` cannot be set below kg already sold.
  - Delete batch only if it has no confirmed orders.
  - Change status following allowed transitions only.
- Admin endpoint: read all batches with filters (e.g., status).
- **Batch status rules (server-enforced):**

| Current | Allowed next | Who | Order side effects |
|---|---|---|---|
| `open` | `dispatched` | Owner operator | confirmed orders → `dispatched` |
| `open` | `cancelled` | Owner operator | confirmed orders → `cancelled`, `paymentStatus` → `refund_pending` |
| `dispatched` | `delivered` | Owner operator | dispatched orders → `delivered` |

`delivered` and `cancelled` are final. Any other transition is rejected.

### 6.4 Orders Module (`modules/order`)
- Create pre-order (User role only) for an open batch.
- Server-side validation:
  - Batch exists, `status === 'open'`, `harvestDate` not passed, `availableKg > 0`.
  - `quantityKg` is a whole number, >= `minOrderKg`, <= `availableKg`.
  - Buyer identity comes from token; operator/admin cannot place orders.
- Calculate `totalAmount` on server; copy batch/operator/buyer snapshot fields.
- Create order as `pending` / `unpaid` with unique `tranId`; initiate SSLCommerz payment and return gateway URL.
- Read endpoints:
  - Buyer: own orders (with status filter support).
  - Operator: orders for own batch.
  - Admin: platform-wide order visibility as needed for operations/analytics.

### 6.5 Payments Module (`modules/payment`) — SSLCommerz
- **Init flow:**
  - Accept order-init request from authenticated user.
  - Create pending order + call SSLCommerz init API with server-calculated amount, `currency: 'BDT'`, `tran_id`, buyer details, and deployed `success_url`/`fail_url`/`cancel_url`.
  - Return `GatewayPageURL` to client.
- **Success callback (server-to-server POST from SSLCommerz):**
  - Validate payment with SSLCommerz Validation API using `val_id`.
  - Verify `tran_id` and amount match the stored order/payment intent.
  - Only when VALID:
    - mark order `confirmed` / `paid`;
    - save `payments` record with `status='VALID'`, `valId`, `cardType`, etc.;
    - atomically decrement batch `availableKg` by `quantityKg` (oversell-safe);
    - redirect to client `/payment/success`.
- **Fail/Cancel callbacks:**
  - mark order `failed` (and unpaid/failed state as defined), save `FAILED` or `CANCELLED` payment record, redirect to client `/payment/fail` or `/payment/cancel`.
- **No-oversell handling (Challenge 4):**
  - Use atomic conditional update when confirming payment:
    - match batch by `_id`, `status: 'open'`, `availableKg >= quantityKg`.
  - If update returns `null` (insufficient stock), do **not** confirm as normal sale; mark order `cancelled` with `paymentStatus: 'refund_pending'`, keep VALID payment record for refund tracking, redirect with clear sold-out/refund-pending outcome.
- **Payment history:** buyer own payment records; admin all transactions with status filter and total valid revenue.

### 6.6 AI Module (`modules/ai`) — Gemini
- Expose server-owned AI endpoint(s), e.g. `POST /api/ai/...` (buyer feature; protected as required).
- Gemini API key read from `.env` server-side only; client never calls Gemini directly.
- Include clear system instruction to keep assistant KrishiHaat-focused and on-topic.
- Include relevant DB data in prompt where useful (e.g., open batches/crop list) for platform-specific answers.
- Handle errors safely (timeout/provider error/quota limit) with friendly API error responses.
- Keep implementation isolated in `modules/ai` (route/controller/service).

### 6.7 Stats & Aggregation
- Use MongoDB aggregation pipelines (`$match`, `$group`, `$sum`, etc.) for overview stats.
- Operator stats (own data only): total batches, open batches, total kg sold, total revenue (valid payments for operator's batches).
- Admin stats: total users, total operators (including pending-verification count), total batches, total revenue (valid payments), and chart-ready aggregation (e.g., revenue by crop category or orders per month).

---

## 7. API Design (High-Level)

> Exact request/response shapes will be finalized during implementation, but endpoints must satisfy the spec and frontend flows.

### Public
- `GET /api/batches` — list batches (search/filter/sort/pagination)
- `GET /api/batches/:id` — batch details
- `GET /api/crops` — public/active crop list (as needed)

### Authenticated User (Buyer)
- `POST /api/orders` (or `/api/payment/init`) — create order + init SSLCommerz (`verifyToken`, `verifyUser`)
- `GET /api/orders/my` — own orders (`verifyToken`, `verifyUser`)
- `GET /api/payments/my` — own payment history (`verifyToken`, `verifyUser`)
- `POST /api/ai/*` — AI features for buyer flows (`verifyToken`, `verifyUser`)

### Operator (Verified for batch mutations)
- `POST /api/batches` — create batch (`verifyToken`, `verifyOperator` + verified)
- `PATCH /api/batches/:id` — edit open batch (`verifyToken`, `verifyOperator`)
- `DELETE /api/batches/:id` — delete eligible batch (`verifyToken`, `verifyOperator`)
- `PATCH /api/batches/:id/status` — status transition (`verifyToken`, `verifyOperator`)
- `GET /api/batches/:id/orders` — orders for own batch (`verifyToken`, `verifyOperator`)
- `GET /api/operator/stats` — operator overview (`verifyToken`, `verifyOperator`)

### Admin
- `POST/PATCH/DELETE /api/crops` — crop management (`verifyToken`, `verifyAdmin`)
- `GET /api/admin/users` — list users (`verifyToken`, `verifyAdmin`)
- `PATCH /api/admin/users/:id/verify` — verify/unverify operator (`verifyToken`, `verifyAdmin`)
- `GET /api/admin/batches` — all batches (`verifyToken`, `verifyAdmin`)
- `GET /api/admin/payments` — all transactions (`verifyToken`, `verifyAdmin`)
- `GET /api/admin/stats` — analytics (`verifyToken`, `verifyAdmin`)

### Payment Callbacks (SSLCommerz)
- `POST /api/payment/success` (or configured success route)
- `POST /api/payment/fail`
- `POST /api/payment/cancel`
- (Optional/internal) IPN/validation support route if needed by chosen SSLCommerz flow.

### Search/Filter/Sort/Pagination Contract (`GET /api/batches`)
- Query params: `search`, `category`, `district`, `sort` (`price-asc|price-desc|harvest-soonest`), `page`, `limit`.
- Server uses MongoDB query/sort/skip/limit (no client-side filtering).
- Response shape:
  ```json
  { "batches": [], "total": 0, "page": 1, "totalPages": 1 }
  ```
- When filters/search/sort change, client resets to page 1 (API supports any valid page).

---

## 8. Business Rules & Validation (Must Enforce Server-Side)

- Only `isVerified === true` operator can create/update/manage batches.
- Batch can be created only from an `isActive === true` crop.
- Buyer can order only when batch is `open`, harvest date not passed, and enough `availableKg` remains.
- `quantityKg` must be an integer, >= `minOrderKg`, and <= `availableKg`.
- `totalAmount` is always computed on server (`quantityKg * pricePerKg + deliveryCharge`).
- `availableKg` decreases only after SSLCommerz payment is validated as VALID.
- When `availableKg` reaches 0, batch is effectively sold out and not orderable.
- Batch edit allowed only while `open`; `totalKg` cannot be reduced below already-sold kg.
- Batch delete allowed only when it has no confirmed orders.
- Crop used by any batch cannot be deleted (deactivate instead).
- Batch status transitions must follow the allowed table; `delivered`/`cancelled` are final.
- Cancelled open batch => confirmed orders become `cancelled` + `paymentStatus: refund_pending`.
- Ownership/visibility: buyer sees only own orders/payments; operator sees only own batches and their orders.
- Never trust role/email/amount/status from client payload when token/server data is authoritative.

---

## 9. Security, Config & Deployment Requirements

### Environment Variables (`.env`, server-only)
- `PORT`, `NODE_ENV`
- `MONGODB_URI` (or equivalent)
- `CLIENT_URL` / allowed origins
- BetterAuth secrets/config + trusted origins
- `JWT_SECRET` (and expiry if used)
- SSLCommerz: store id, store password, sandbox/base URLs, callback base URL
- `GEMINI_API_KEY` (server-only)
- Any other required app secrets

### Security Controls
- Validate and sanitize request input (body/query/params).
- Use CORS allowlist including production frontend domain.
- Add production domain to BetterAuth trusted origins.
- Do not expose secrets or stack traces in production responses.
- Use consistent error responses (`401`/`403`/`404`/`400`/`500`).
- Ensure payment validation checks both `tran_id` and amount before confirming.

### Deployment/Runtime
- Server must run without CORS/404/504 errors in production.
- Health/root route for uptime check.
- SSLCommerz callback URLs must use deployed server URLs (no localhost).
- Stable route handling for deployed environment (including proper not-found/error middleware).

---

## 10. Non-Functional Requirements

- **Modularity:** clear separation of route/controller/service/model per feature.
- **Reliability:** atomic stock update for payment confirmation; idempotent-safe callback handling where possible.
- **Maintainability:** consistent naming, small functions, centralized error/response helpers.
- **Performance:** server-side pagination/filter/sort using DB queries and indexes where appropriate (e.g., batch status/harvestDate/crop/category/district, unique tranId).
- **Observability:** meaningful server logs for payment callbacks and critical failures (without leaking secrets).
- **Data quality:** seed data for realistic demo/testing (>=8 crops, >=2 verified operators, >=10 batches with mixed statuses including sold out/dispatched/delivered, some paid orders).

---

## 11. Risks, Edge Cases & Clarifications

### Key Risks / Edge Cases
- **Race condition (oversell):** concurrent payment confirmations for last kg. *Mitigation:* atomic conditional `findOneAndUpdate` with `$gte` and `$inc`.
- **Payment spoofing/tampering:** fake success callback or amount mismatch. *Mitigation:* server-side SSLCommerz validation + `tran_id`/amount verification.
- **Duplicate callbacks:** gateway may retry callbacks. *Mitigation:* idempotent checks by order/payment state and `tranId`.
- **Auth integration complexity:** BetterAuth manages auth collections while challenge requires JWT verification middleware in Express. *Mitigation:* define a clear token-issuance/verification contract early (or adapter strategy) and document it.
- **Role/verification bypass:** client-forged role or unverified operator actions. *Mitigation:* server-side role normalization and middleware checks.
- **Data consistency:** snapshot fields vs source changes. *Mitigation:* copy required snapshot fields at order/batch creation time.
- **Deployment mismatch:** localhost callback URLs/CORS/origin misconfig. *Mitigation:* env-driven base URLs and production checklist.

### Clarifications to Confirm (before implementation)
1. **Auth contract between Next.js BetterAuth and Express API:** how JWT is issued/retrieved for the Express `verifyToken` middleware (BetterAuth session/token endpoint or custom JWT signing).
2. **Order init endpoint shape:** single endpoint (`POST /api/orders`) that also returns `GatewayPageURL`, or split create/init endpoints (spec allows either style).
3. **Payment callback method/paths:** exact SSLCommerz POST routes and client redirect URLs/env names.
4. **User model source of truth:** whether to query BetterAuth `user` collection directly via Mongoose model or via BetterAuth APIs for profile/admin updates.
5. **Soft-delete vs hard-delete policy** for users/crops/batches beyond stated rules (default to spec rules).

---

## 12. Suggested Backend Implementation Order (Small Steps)

1. **Foundation:** project structure, env config, Express app bootstrap, DB connection, health route, global error handling.
2. **Core domain models:** crop/batch/order/payment schemas and module scaffolding.
3. **Crop module:** CRUD + validation + delete/deactivate rules.
4. **Batch module (public + operator):** create/list/detail/edit/delete/status rules.
5. **Auth middleware:** `verifyToken`, role middlewares, ownership guards.
6. **Order module:** server-side validation, total calculation, pending order creation.
7. **SSLCommerz payment flow:** init, success/fail/cancel, validation, atomic stock decrement, payment records.
8. **Aggregation endpoints:** operator/admin stats.
9. **AI module:** Gemini endpoint with system instruction + DB context + error handling.
10. **Hardening:** CORS/trusted origins, logging, seed script/data, deployment config, README updates.

---

## 13. Backend Acceptance Checklist

- [ ] Modular Express structure with required feature modules (route/controller/service/model).
- [ ] 5 core collections implemented with required fields/rules.
- [ ] Role + operator verification enforced server-side.
- [ ] JWT/token and role middlewares return correct `401`/`403`.
- [ ] Server-side search/filter/sort/pagination for batches.
- [ ] SSLCommerz sandbox flow works with server-side validation and deployed callback URLs.
- [ ] No overselling (atomic conditional stock decrement).
- [ ] Aggregation-based stats endpoints for operator/admin.
- [ ] Gemini AI endpoint is server-only and KrishiHaat-focused.
- [ ] `.env` used for all secrets; no secrets hardcoded.
- [ ] Seed data prepared for full demo flow.
- [ ] 12+ meaningful server commits and README-ready backend details.