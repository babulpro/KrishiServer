# KrishiHaat Backend — Frontend API Documentation

This document is the frontend integration reference for the deployed KrishiHaat backend.

## 1) Base URLs

- **Production backend:** `https://krishi-server.vercel.app`
- **Production frontend:** `https://krishi-haat-phi.vercel.app`
- **Local backend:** `http://localhost:5000`

Use the production backend URL from the frontend:

```js
const API_BASE = "https://krishi-server.vercel.app";
```

---

## 2) Auth Model (Important)

This backend uses **two auth layers**:

### A. BetterAuth session (cookie-based)
Used for sign up / sign in / social login / session / sign out.

- BetterAuth routes are mounted at: `/api/auth/*`
- BetterAuth manages session cookies.
- Frontend requests to BetterAuth auth/session endpoints should include credentials (`credentials: "include"`).

### B. App JWT (Bearer token)
Used for protected business APIs (users/crops/batches/orders/payments/admin/ai).

Flow:
1. User logs in via BetterAuth (`/api/auth/*`).
2. Frontend calls `GET /api/auth-token` (with BetterAuth session cookie).
3. Backend returns `{ data: { token } }`.
4. Frontend sends token on protected API calls:

```http
Authorization: Bearer <JWT_TOKEN>
```

### Role-based access
Roles: `user`, `operator`, `admin`

- `user`: normal buyer/customer (default)
- `operator`: farm operator (must be verified by admin for batch create/manage actions)
- `admin`: manages crops/users/batches/payments

> Admin cannot self-register as admin. Admin role is assigned manually in DB.

---

## 3) CORS / Cookies / Frontend Setup

Backend CORS uses `CLIENT_URL` env var.

Current production frontend should be allowed:
- `CLIENT_URL=https://krishi-haat-phi.vercel.app`

For browser auth cookie flows (BetterAuth), use:
- `fetch(..., { credentials: "include" })`
- Axios: `withCredentials: true`

For protected API calls, also send:
- `Authorization: Bearer <token>`

### Google login (OAuth)
Google OAuth is handled by BetterAuth on backend.
- Backend callback URL (Google Console): `https://krishi-server.vercel.app/api/auth/callback/google`
- Frontend origin must be allowed in backend `CLIENT_URL` and Google OAuth console origins.

---

## 4) Common Response Format

Most app APIs return:

```json
{
  "success": true,
  "message": "...",
  "data": { }
}
```

Errors usually return:

```json
{
  "success": false,
  "message": "..."
}
```

Validation errors (Zod) may include:

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [ ... ]
}
```

Auth/permission errors:
- `401` = missing/invalid token or no active session
- `403` = authenticated but not allowed (wrong role / unverified operator / CORS origin)

---

## 5) Data Enums / Shapes (Frontend Reference)

### Crop categories (`category`)
`"Fruit" | "Vegetable" | "Rice & Grain" | "Fish" | "Honey & Dairy" | "Spice"`

### Batch status (`status`)
`"open" | "dispatched" | "delivered" | "cancelled"`

### Order status (`status`)
`"pending" | "confirmed" | "dispatched" | "delivered" | "failed" | "cancelled"`

### Order payment status (`paymentStatus`)
`"unpaid" | "paid" | "refund_pending"`

### Payment record status (`status`)
`"INIT" | "PAID" | "FAILED" | "CANCELLED" | "REFUND_PENDING"`

---

## 6) Endpoint Reference (Postman-style)

> Unless noted, endpoints are under `https://krishi-server.vercel.app`

## 6.1 Health

### GET `/api/health`
- **Auth:** none
- **Response 200**
```json
{
  "success": true,
  "message": "KrishiHaat server is running"
}
```

---

## 6.2 Auth (BetterAuth + App JWT)

### A) BetterAuth managed routes
**Base:** `/api/auth/*` (BetterAuth handler)

Common endpoints used by frontend (BetterAuth default behavior):
- `POST /api/auth/sign-up/email`
- `POST /api/auth/sign-in/email`
- `POST /api/auth/sign-in/social`
- `POST /api/auth/request-password-reset`
- `GET /api/auth/reset-password/:token` (email link target; redirects to frontend with `?token=` or `?error=INVALID_TOKEN`)
- `POST /api/auth/reset-password`
- `GET /api/auth/get-session`
- `POST /api/auth/sign-out`
- `GET /api/auth/callback/google` (OAuth callback; browser redirect flow)

#### Example: Sign up (email/password)
`POST /api/auth/sign-up/email`

```json
{
  "name": "Babul Hossain",
  "email": "babul@example.com",
  "password": "Pass@1234",
  "phone": "01700000000",
  "district": "Rajshahi",
  "address": "Some address",
  "farmName": "Green Farm",
  "role": "operator"
}
```

Notes:
- `role` is normalized server-side:
  - `"operator"` allowed
  - anything else becomes `"user"`
  - `"admin"` cannot be self-registered
- Extra fields supported by backend config: `phone`, `district`, `address`, `farmName`, `role`, `isVerified`

#### Example: Sign in (email/password)
`POST /api/auth/sign-in/email`

```json
{
  "email": "babul@example.com",
  "password": "Pass@1234"
}
```

#### Example: Social sign-in (Google)
`POST /api/auth/sign-in/social`

```json
{
  "provider": "google",
  "callbackURL": "https://krishi-haat-phi.vercel.app"
}
```

> BetterAuth social flow is redirect-based in browser. For frontend, prefer BetterAuth client SDK or follow BetterAuth redirect response.

#### Example: Request password reset
`POST /api/auth/request-password-reset`

```json
{
  "email": "babul@example.com",
  "redirectTo": "https://krishi-haat-phi.vercel.app/reset-password"
}
```

- Always returns `200 { "status": true, "message": "..." }` for unknown emails too (no account enumeration).
- If the email exists, the backend sends a Resend transactional email whose link (valid 30 minutes) redirects to `redirectTo` with `?token=<token>` or `?error=INVALID_TOKEN`.
- `redirectTo` must be an origin listed in `CLIENT_URL`.
- Requires `RESEND_API_KEY` on the backend (optional `EMAIL_FROM`; default `KrishiHaat <onboarding@resend.dev>` for Resend testing, which only delivers to the Resend account owner's address).

#### Example: Confirm new password
`POST /api/auth/reset-password`

```json
{
  "token": "<token from redirect URL>",
  "newPassword": "NewPass@123"
}
```

- Success: `200 { "status": true }`.
- Invalid/expired token: `400`.
- Existing BetterAuth sessions are revoked after a successful password reset.
- For Google-only accounts, resetting the password adds an email/password credential to the same user.

### B) App JWT endpoint (custom)

### GET `/api/auth-token`
- **Auth:** BetterAuth session cookie required
- **Purpose:** exchange active BetterAuth session for app JWT

**Response 200**
```json
{
  "success": true,
  "message": "JWT generated successfully",
  "data": {
    "token": "<jwt>"
  }
}
```

**Error 401**
```json
{
  "success": false,
  "message": "No active session. Please login first."
}
```

### GET `/api/auth/me-test`
- **Auth:** `Bearer JWT`
- **Purpose:** quick token test

**Response 200**
```json
{
  "success": true,
  "message": "Token verified successfully",
  "data": {
    "user": {
      "id": "...",
      "email": "user@example.com",
      "role": "user"
    }
  }
}
```

---

## 6.3 User Profile

### GET `/api/users/me`
- **Auth:** `Bearer JWT`

**Response 200**
```json
{
  "success": true,
  "message": "Profile retrieved successfully",
  "data": {
    "user": {
      "_id": "...",
      "name": "...",
      "email": "...",
      "role": "user",
      "phone": "...",
      "district": "...",
      "address": "...",
      "farmName": "...",
      "isVerified": false
    }
  }
}
```

### PATCH `/api/users/me`
- **Auth:** `Bearer JWT`
- **Body (any subset, at least 1 field)**

```json
{
  "name": "Updated Name",
  "image": "https://example.com/avatar.png",
  "phone": "01700000000",
  "district": "Dhaka",
  "address": "Road 1, Dhaka",
  "farmName": "My Farm"
}
```

**Notes**
- `role`, `email`, `isVerified` cannot be changed from this endpoint.

---

## 6.4 Crops

### GET `/api/crops`
- **Auth:** none
- **Query params (optional):**
  - `category` = one of crop categories
  - `isActive` = `true` | `false`

**Example**
`GET /api/crops?category=Fruit&isActive=true`

**Response 200**
```json
{
  "success": true,
  "message": "Crops retrieved successfully",
  "data": {
    "crops": [
      {
        "_id": "...",
        "name": "Mango",
        "category": "Fruit",
        "image": "https://...",
        "season": "Summer",
        "description": "...",
        "isActive": true
      }
    ]
  }
}
```

### POST `/api/crops` (Admin)
- **Auth:** `Bearer JWT` (admin)

```json
{
  "name": "Mango",
  "category": "Fruit",
  "image": "https://example.com/mango.jpg",
  "season": "Summer",
  "description": "Sweet mango",
  "isActive": true
}
```

### PATCH `/api/crops/:id` (Admin)
- **Auth:** `Bearer JWT` (admin)
- **Body:** any subset of create fields

```json
{
  "season": "Late Summer",
  "isActive": true
}
```

### DELETE `/api/crops/:id` (Admin)
- **Auth:** `Bearer JWT` (admin)
- **Behavior:** soft delete (sets `isActive: false`)

---

## 6.5 Batches (Harvest Listings)

### GET `/api/batches` (Public)
- **Auth:** none
- **Query params (optional):**
  - `search` (matches title/cropName)
  - `cropId` (exact crop ObjectId filter, e.g. for similar batches)
  - `category`
  - `district`
  - `sort` = `price-asc` | `price-desc` | `harvest-soonest`
  - `page` (default 1)
  - `limit` (default 9, max 50)

**Example**
`GET /api/batches?search=mango&district=Rajshahi&sort=harvest-soonest&page=1&limit=9`

**Response 200**
```json
{
  "success": true,
  "message": "Batches retrieved successfully",
  "data": {
    "batches": [ /* batch objects */ ],
    "total": 12,
    "page": 1,
    "totalPages": 2
  }
}
```

### GET `/api/batches/:id` (Public)
- **Auth:** none

### GET `/api/batches/my` (Operator)
- **Auth:** `Bearer JWT` (role `operator` or `admin`)

### GET `/api/batches/:id/orders` (Operator, owner only)
- **Auth:** `Bearer JWT` (operator/admin, must own batch)
- **Returns:** batch, orders, summary

**Response data shape**
```json
{
  "batch": { /* batch */ },
  "orders": [ /* orders */ ],
  "summary": {
    "totalOrders": 3,
    "totalKgSold": 30,
    "kgLeft": 70,
    "paidRevenue": 4500,
    "orderStatusCounts": {
      "confirmed": 2,
      "delivered": 1
    }
  }
}
```

### POST `/api/batches` (Verified operator)
- **Auth:** `Bearer JWT` (operator/admin)
- **Extra rule:** operator must be verified (`isVerified: true`)

```json
{
  "cropId": "<cropObjectId>",
  "title": "Premium Mango Harvest",
  "image": "https://res.cloudinary.com/<cloud>/image/upload/v1/krishi-haat/batches/mango.jpg",
  "pricePerKg": 120,
  "minOrderKg": 5,
  "totalKg": 100,
  "harvestDate": "2026-06-10",
  "deliveryWindow": "June 12-14",
  "location": {
    "district": "Rajshahi",
    "address": "Bagha, Rajshahi"
  }
}
```

**Notes**
- `image` is optional and must be a valid URL (frontend uploads to Cloudinary unsigned preset and sends the returned `secure_url`).
- `availableKg` is set automatically to `totalKg` on create.
- `minOrderKg` must be <= `totalKg`.
- **Free plan limit:** operators without an active Premium subscription can have at most **3 active batches** (statuses `open` and `dispatched`; `delivered` and `cancelled` do not count). Creating a 4th active batch returns `403` with `Free plan allows up to 3 active batches. Upgrade to Premium for unlimited batches.`
- Active Premium operators (see Operator Premium Subscriptions) can create unlimited active batches.

### PATCH `/api/batches/:id` (Verified operator, owner, open batch only)
- **Auth:** `Bearer JWT` (verified operator/admin, owner)
- **Body:** any subset (at least 1 field)

```json
{
  "image": "https://res.cloudinary.com/<cloud>/image/upload/v1/krishi-haat/batches/mango-new.jpg",
  "pricePerKg": 130,
  "totalKg": 120,
  "deliveryWindow": "June 13-15",
  "location": {
    "district": "Rajshahi",
    "address": "Updated address"
  }
}
```

**Rules**
- Only `open` batches can be edited.
- `totalKg` cannot be less than already sold quantity.
- `availableKg` is recalculated when `totalKg` changes.
- `image`, when provided, must be a valid URL; omitting it keeps the current image.

### PATCH `/api/batches/:id/status` (Verified operator, owner)
- **Auth:** `Bearer JWT` (verified operator/admin, owner)

```json
{
  "status": "dispatched"
}
```

**Allowed status values in request:** `"dispatched" | "delivered" | "cancelled"`

**Allowed transitions**
- `open -> dispatched` (confirmed orders become `dispatched`)
- `open -> cancelled` (confirmed orders become `cancelled` + `paymentStatus: refund_pending`)
- `dispatched -> delivered` (dispatched orders become `delivered`)

All other transitions are rejected.

### DELETE `/api/batches/:id` (Verified operator, owner)
- **Auth:** `Bearer JWT` (verified operator/admin, owner)
- **Rule:** only allowed if **no orders exist** for the batch (safe delete to preserve history)

---

## 6.6 Orders (Buyer)

### POST `/api/orders` (Create order + Stripe checkout)
- **Auth:** `Bearer JWT` (role `user`)
- **Purpose:** creates pending order and returns Stripe checkout URL

```json
{
  "batchId": "<batchObjectId>",
  "quantityKg": 10,
  "phone": "01700000000",
  "address": "Dhaka, Bangladesh"
}
```

**Notes**
- `phone` and `address` are optional in request **if** they already exist in user profile.
- Server validates:
  - batch exists and is open
  - harvest date not passed
  - quantity >= minOrderKg
  - quantity <= availableKg
- Server calculates `totalAmount = quantityKg * pricePerKg`.

**Response 201 (example)**
```json
{
  "success": true,
  "message": "Order created. Complete payment to confirm.",
  "data": {
    "order": {
      "_id": "...",
      "batchId": "...",
      "cropName": "Mango",
      "batchTitle": "Premium Mango Harvest",
      "buyerEmail": "buyer@example.com",
      "quantityKg": 10,
      "unitPrice": 120,
      "totalAmount": 1200,
      "status": "pending",
      "paymentStatus": "unpaid",
      "tranId": "KH-...",
      "stripeSessionId": "cs_..."
    },
    "checkoutUrl": "https://checkout.stripe.com/...",
    "sessionId": "cs_..."
  }
}
```

**Frontend next step:** redirect user to `data.checkoutUrl`.

### GET `/api/orders/my`
- **Auth:** `Bearer JWT` (role `user`)
- **Query (optional):** `status=pending|confirmed|dispatched|delivered|failed|cancelled`

**Example**
`GET /api/orders/my?status=confirmed`

### POST `/api/orders/:id/pay` (Resume payment for an unpaid order)
- **Auth:** `Bearer JWT` (role `user`, order owner only)
- **Purpose:** returns a secure checkout URL to finish paying an existing unpaid order
- **Behavior:**
  - Reuses the current Stripe Checkout Session while it is still open
  - Creates a fresh session if the previous one expired
  - Rejects orders that are already paid, refunding, or no longer payable
  - Re-checks that the batch is open, harvest has not passed, and stock is still available
- **Response 200**
```json
{
  "success": true,
  "message": "Secure payment started",
  "data": {
    "order": { "_id": "...", "status": "pending", "paymentStatus": "unpaid" },
    "checkoutUrl": "https://checkout.stripe.com/...",
    "sessionId": "cs_..."
  }
}
```

**Frontend next step:** redirect the buyer to `data.checkoutUrl`.

---

## 6.7 Payments (Stripe)

### GET `/api/payments/my` (Buyer)
- **Auth:** `Bearer JWT` (role `user`)
- **Query (optional):** `status=INIT|PAID|FAILED|CANCELLED|REFUND_PENDING`

**Response 200**
```json
{
  "success": true,
  "message": "Payments retrieved successfully",
  "data": {
    "payments": [
      {
        "_id": "...",
        "type": "order",
        "orderId": "...",
        "tranId": "KH-...",
        "amount": 1200,
        "currency": "bdt",
        "status": "PAID",
        "stripeSessionId": "cs_...",
        "buyerEmail": "...",
        "operatorEmail": "...",
        "cropName": "Mango"
      }
    ]
  }
}
```

### POST `/api/payments/webhook` (Stripe server-to-server)
- **Auth:** Stripe signature (`stripe-signature` header), not JWT
- **Body:** raw JSON (Stripe webhook)
- **Frontend does NOT call this**

Purpose:
- verifies Stripe signature
- confirms payment
- marks order/payment
- decrements batch stock atomically (no oversell)
- handles expired/failed/cancelled/idempotent cases
- handles operator Premium subscription checkout (`customer.subscription.created/updated/deleted` events and subscription-mode `checkout.session.completed`). Deleted users' active subscriptions are cancelled automatically.
- records paid operator Premium invoices (`invoice.paid` / `invoice.payment_succeeded`) as subscription payment records in the `payments` collection (`type: "subscription"`, `plan`, `stripeInvoiceId`, `stripeSubscriptionId`). Initial subscription checkout payments are recorded immediately from `checkout.session.completed`, using the invoice id when available, so receipt of `invoice.paid` is idempotent.

---

## 6.7.1 Operator Premium Subscriptions (Stripe recurring)

Operators on the Free plan can keep up to **3 active batches** at a time (`open` + `dispatched`). Active Premium subscribers unlock unlimited active batches.

Plans (recurring Stripe subscriptions, currency `bdt`):
- **Monthly:** `৳299 / month`
- **Yearly:** `৳2,999 / year`

### GET `/api/subscriptions/status`
- **Auth:** `Bearer JWT` (operator)
- **Purpose:** current subscription state + batch usage + plan pricing. Also refreshes status from Stripe when a subscription exists.

**Response 200**
```json
{
  "success": true,
  "message": "Subscription status retrieved successfully",
  "data": {
    "isPremium": false,
    "plan": null,
    "status": "inactive",
    "currentPeriodEnd": null,
    "activeBatchCount": 2,
    "freeActiveBatchLimit": 3,
    "activeBatchRemaining": 1,
    "plans": {
      "monthly": { "amount": 299, "currency": "bdt" },
      "yearly": { "amount": 2999, "currency": "bdt" }
    }
  }
}
```
- `activeBatchRemaining` is `null` for Premium (unlimited).
- `plan` = `"monthly" | "yearly" | null`.
- `status` = Stripe subscription status (e.g. `"active"`, `"trialing"`, `"past_due"`, `"canceled"`) or `"inactive"` when the user never subscribed.
- `currentPeriodEnd` is the end of the current paid period (renews automatically).

### POST `/api/subscriptions/checkout`
- **Auth:** `Bearer JWT` (verified operator; unverified operators get `403`)
- **Purpose:** creates a Stripe Checkout Session in `subscription` mode and returns the hosted checkout URL.

```json
{
  "plan": "monthly"
}
```
- `plan` = `"monthly" | "yearly"`.
- If the operator already has an active Premium subscription: `400 You already have an active Premium subscription`.

**Response 201**
```json
{
  "success": true,
  "message": "Premium checkout session created",
  "data": {
    "url": "https://checkout.stripe.com/c/pay/cs_...",
    "sessionId": "cs_...",
    "plan": "monthly",
    "amount": 299,
    "currency": "bdt"
  }
}
```

**Frontend flow**
1. Call `POST /api/subscriptions/checkout` and redirect the browser to `data.url`.
2. Stripe returns to `<CLIENT_URL>/dashboard/operator/premium?checkout=success&session_id=...` (or `?checkout=cancelled`).
3. On success, poll `GET /api/subscriptions/status` until `isPremium` is `true` (webhook activates it asynchronously).
4. Stripe webhook updates `premiumPlan`, `premiumStatus`, and `premiumCurrentPeriodEnd` on the user. Renewals/cancellations are reflected on the next status call even if a subscription webhook event is missed.

---

## 6.8 Admin

### GET `/api/admin/users`
- **Auth:** `Bearer JWT` (admin)
- **Query (optional):** `role=user|operator|admin`

### PATCH `/api/admin/users/:id/verify`
- **Auth:** `Bearer JWT` (admin)
- **Purpose:** verify/unverify operator

```json
{
  "isVerified": true
}
```

**Notes**
- Only users with role `operator` can be verified/unverified.

### PATCH `/api/admin/users/:id/role`
- **Auth:** `Bearer JWT` (admin)
- **Purpose:** change a user's role

```json
{
  "role": "user | operator | admin"
}
```

**Notes**
- Admin cannot change their own role.
- Changing a user's role resets `isVerified` to `false`; newly promoted operators must be verified separately.

### DELETE `/api/admin/users/:id`
- **Auth:** `Bearer JWT` (admin)
- **Purpose:** permanently delete a user and all related activity
- **Cascade:** deletes the user's batches (matched by operator email), any orders they placed or that belong to their batches, related payment records, BetterAuth login sessions/accounts, and the user profile.
- Admin cannot delete their own account.

**Response data shape**
```json
{
  "user": { "id": "...", "name": "...", "email": "...", "role": "operator" },
  "deleted": {
    "batches": 2,
    "orders": 5,
    "payments": 5,
    "sessions": 3,
    "accounts": 1
  }
}
```

### GET `/api/admin/batches`
- **Auth:** `Bearer JWT` (admin)
- **Query (optional):** `status=open|dispatched|delivered|cancelled`

### GET `/api/admin/payments`
- **Auth:** `Bearer JWT` (admin)
- **Query (optional):** `status=INIT|PAID|FAILED|CANCELLED|REFUND_PENDING`

Returns both buyer order payment records (`type: "order"`) and operator Premium subscription payment records (`type: "subscription"`), newest first. Subscription records include `plan` (`monthly`/`yearly`) and have `operatorEmail` set to the subscribing operator; `cropName` is a display label such as `Operator Premium (Yearly)`. Legacy order records without `type` are treated as orders.

**Response data shape**
```json
{
  "payments": [
    {
      "_id": "...",
      "type": "order",
      "orderId": "...",
      "tranId": "KH-...",
      "amount": 460,
      "currency": "bdt",
      "status": "PAID",
      "buyerEmail": "buyer@example.com",
      "operatorEmail": "operator@example.com",
      "cropName": "Milk",
      "createdAt": "..."
    },
    {
      "_id": "...",
      "type": "subscription",
      "tranId": "SUB-in_...",
      "amount": 2999,
      "currency": "bdt",
      "status": "PAID",
      "plan": "yearly",
      "stripeInvoiceId": "in_...",
      "stripeSubscriptionId": "sub_...",
      "buyerEmail": "operator@example.com",
      "operatorEmail": "operator@example.com",
      "cropName": "Operator Premium (Yearly)",
      "createdAt": "..."
    }
  ],
  "summary": {
    "totalPaidRevenue": 3459,
    "paidPaymentsCount": 2,
    "orderRevenue": 460,
    "orderPaymentsCount": 1,
    "subscriptionRevenue": 2999,
    "subscriptionPaymentsCount": 1
  }
}
```
- `totalPaidRevenue` and `paidPaymentsCount` combine paid order and subscription payments.
- `orderRevenue` / `orderPaymentsCount` and `subscriptionRevenue` / `subscriptionPaymentsCount` provide the split for admin revenue cards.

---

## 6.9 AI (Gemini Harvest Assistant)

### POST `/api/ai/harvest-assistant`
- **Auth:** `Bearer JWT` (any signed-in role: `user`, `operator`, or `admin`)
- **Purpose:** ask harvest/batch recommendation questions; uses real open-batch DB data

```json
{
  "message": "I need 10 kg mango near Rajshahi this week",
  "history": [
    { "role": "user", "content": "Show me something fresh from Rajshahi" },
    { "role": "assistant", "content": "Here are open Rajshahi batches..." }
  ]
}
```
- `history` is optional (max 8 recent messages, oldest first). The frontend sends recent chat turns so follow-up questions keep context.

**Response 200 (example shape)**
```json
{
  "success": true,
  "message": "AI response generated successfully",
  "data": {
    "reply": "AI text...",
    "suggestedBatches": [
      {
        "id": "...",
        "cropName": "Mango",
        "title": "Premium Mango Harvest",
        "category": "Fruit",
        "pricePerKg": 120,
        "minOrderKg": 5,
        "availableKg": 90,
        "harvestDate": "2026-06-10T00:00:00.000Z",
        "deliveryWindow": "June 12-14",
        "district": "Rajshahi",
        "farmName": "Green Farm",
        "status": "open"
      }
    ],
    "totalOpenBatchesConsidered": 12
  }
}
```

**Notes**
- `message` is required, max 500 chars.
- `history` is optional: array of `{ role: "user" | "assistant", content }` (max 8 items, each max 1000 chars).
- Gemini key is server-side only.
- `suggestedBatches` contains only the batches the assistant actually recommended for the question (up to 3, best match first), mapped to real open batches. It is empty when nothing matches.

**Errors**
| HTTP | Message | Cause |
| --- | --- | --- |
| 429 | `AI service is busy. Please try again shortly.` | Gemini quota or rate limit |
| 502 | `AI service is not configured correctly` | Missing/invalid API key or permission |
| 502 | `AI model "<model>" is unavailable. Check GEMINI_MODEL.` | Model retired, unsupported, or not found |
| 502 | `AI service is temporarily unavailable. Please try again.` | Gemini 5xx response |
| 502 | `AI service is unavailable right now` | Other/unclassified request failure |
| 504 | `AI service timed out. Please try again.` | Gemini timeout |

---

## 6.10 Stats & Aggregations

Both endpoints use MongoDB aggregation pipelines and return only the authenticated role's allowed data.

### GET `/api/operator/stats`
- **Auth:** `Bearer JWT` (role `operator`)
- **Purpose:** operator dashboard overview for the logged-in operator only

**Response 200**
```json
{
  "success": true,
  "message": "Operator stats retrieved successfully",
  "data": {
    "totalBatches": 7,
    "openBatches": 5,
    "totalKgListed": 2150,
    "totalKgSold": 380,
    "availableKg": 1770,
    "totalOrders": 12,
    "paidOrdersCount": 8,
    "unpaidOrdersCount": 4,
    "unpaidRevenue": 2400,
    "refundPendingOrdersCount": 0,
    "totalRevenue": 21450,
    "paidPaymentsCount": 4
  }
}
```
- `totalRevenue` and `paidPaymentsCount` count only paid harvest order payments for this operator; operator Premium subscription payments are excluded from operator sales revenue.
- `totalOrders`, `paidOrdersCount`, `unpaidOrdersCount`, and `unpaidRevenue` summarize all orders across the operator's batches.

### GET `/api/operator/orders`
- **Auth:** `Bearer JWT` (role `operator`)
- **Purpose:** list all orders across the logged-in operator's batches, with payment summary for the operator dashboard
- **Query (optional):** `paymentStatus=paid|unpaid|refund_pending`

**Response 200**
```json
{
  "success": true,
  "message": "Operator orders retrieved successfully",
  "data": {
    "orders": [ /* operator's orders, newest first */ ],
    "summary": {
      "totalOrders": 12,
      "paidOrdersCount": 8,
      "paidRevenue": 21450,
      "unpaidOrdersCount": 4,
      "unpaidRevenue": 2400,
      "refundPendingOrdersCount": 0,
      "refundPendingRevenue": 0
    }
  }
}
```
- `summary` always covers all orders for the operator, even when `paymentStatus` filters the returned `orders` list.
- `paidRevenue` is the total amount of orders with `paymentStatus: "paid"`.
- `unpaidRevenue` is the total amount of orders where payment is not done (`paymentStatus: "unpaid"`).
- Orders with `paymentStatus: "refund_pending"` are reported separately and are not counted as paid or unpaid revenue.

### GET `/api/admin/stats`
- **Auth:** `Bearer JWT` (role `admin`)
- **Purpose:** platform overview plus chart-ready paid revenue aggregation

**Response 200**
```json
{
  "success": true,
  "message": "Admin stats retrieved successfully",
  "data": {
    "users": {
      "total": 9,
      "buyers": 4,
      "operators": 4,
      "verifiedOperators": 3,
      "pendingOperators": 1
    },
    "crops": { "total": 10, "active": 9 },
    "batches": {
      "total": 15,
      "open": 10,
      "dispatched": 2,
      "delivered": 2,
      "cancelled": 1
    },
    "payments": {
      "totalPaidRevenue": 54050,
      "paidPaymentsCount": 8,
      "orderRevenue": 51051,
      "orderPaymentsCount": 7,
      "subscriptionRevenue": 2999,
      "subscriptionPaymentsCount": 1
    },
    "chart": {
      "revenueByCrop": [
        { "label": "Operator Premium", "value": 2999, "payments": 1 },
        { "label": "Mango", "value": 14250, "payments": 2 },
        { "label": "Banana", "value": 13500, "payments": 1 }
      ],
      "revenueByMonth": [
        { "label": "2026-12", "value": 54050, "payments": 8 }
      ]
    }
  }
}
```

**Notes**
- Revenue uses only `payments.status === "PAID"` and includes both harvest order payments and operator Premium subscription payments.
- `payments.orderRevenue` / `payments.orderPaymentsCount` cover harvest orders; `payments.subscriptionRevenue` / `payments.subscriptionPaymentsCount` cover operator subscriptions.
- `revenueByCrop` aggregates order payments by crop and groups subscription payments under the `Operator Premium` label, sorted highest revenue first and limited to 8 sources.
- `revenueByMonth` combines order and subscription revenue, sorted oldest to newest for chart display.

---

## 7) Frontend Integration Flows

## 7.1 Login (email/password) + token setup
1. `POST /api/auth/sign-in/email` (BetterAuth, `credentials: "include"`)
2. `GET /api/auth-token` (`credentials: "include"`)
3. Store JWT (memory/context; or secure storage strategy of your choice)
4. Call protected APIs with `Authorization: Bearer <token>`

## 7.2 Google login
1. Start Google sign-in via BetterAuth (`/api/auth/sign-in/social` provider=`google`) or BetterAuth client
2. After successful callback/session, call `GET /api/auth-token` with credentials
3. Use JWT for protected APIs

## 7.3 Buyer order flow
1. Show public batches: `GET /api/batches`
2. Show batch details: `GET /api/batches/:id`
3. Place order: `POST /api/orders` (Bearer JWT)
4. Redirect browser to `checkoutUrl`
5. If checkout is not completed, `GET /api/orders/my` returns the order with `paymentStatus: "unpaid"`; resume payment with `POST /api/orders/:id/pay` and redirect to its `checkoutUrl`
6. After Stripe redirect back to frontend success/cancel page:
   - show pending/confirmed status by calling `GET /api/orders/my`
   - webhook (server-side) is the source of truth for confirmation

## 7.4 Operator flow
1. Login as operator
2. Admin verifies operator (`isVerified=true`)
3. Operator creates batches (`POST /api/batches`) — Free plan allows up to 3 active batches at a time
4. When the Free limit is reached, upgrade via `POST /api/subscriptions/checkout` (`monthly` or `yearly`) and redirect to Stripe Checkout; poll `GET /api/subscriptions/status` until `isPremium=true`
5. Operator manages own batches (`/api/batches/my`, patch/status/delete). Delivered/cancelled batches free a Free-plan slot
6. Operator views batch orders summary (`/api/batches/:id/orders`) and the operator Payments & Orders page (`GET /api/operator/orders?paymentStatus=paid|unpaid|refund_pending`)

## 7.5 Admin flow
1. Login as admin
2. View users / verify operators
3. Manage crops
4. Monitor batches and payments

---

## 8) Postman Quick Setup

### Environment variables (suggested)
- `baseUrl` = `https://krishi-server.vercel.app` (or `http://localhost:5000`)
- `token` = JWT from `/api/auth-token`

### Common headers
For JSON APIs:
```http
Content-Type: application/json
```

For protected APIs:
```http
Authorization: Bearer {{token}}
```

### Local BetterAuth cookie testing tip
- Use `http://localhost:5000` (not `127.0.0.1`) so cookies behave consistently.

---

## 9) Important Frontend Notes / Gotchas

- **Do not call Stripe webhook from frontend.**
- **Do not trust client-side price totals.** Server calculates totals.
- **Order confirmation is webhook-driven.** After Stripe checkout, poll/refetch order status.
- **Batch availability changes after successful payment** (atomic decrement).
- `POST /api/orders` requires role `user` (buyer). Operator/admin tokens will be rejected by role guard.
- `POST /api/ai/harvest-assistant` accepts any signed-in role (`user`, `operator`, `admin`); no token gets `401`.
- Operator batch create/manage endpoints require operator role and (for most actions) verified operator status.
- Operator Premium subscriptions are **recurring Stripe subscriptions**; `premiumStatus`/access depends on webhook updates and Stripe sync. Free operators are limited to 3 active batches (`open`/`dispatched`).
- Delete batch is blocked when any order exists for that batch (history safety).

---

## 10) Quick Smoke Test URLs

- Health: `GET https://krishi-server.vercel.app/api/health`
- Public crops: `GET https://krishi-server.vercel.app/api/crops`
- Public batches: `GET https://krishi-server.vercel.app/api/batches`

These are safe to test from browser/Postman without auth.
