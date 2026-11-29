# TicketRush Payment Service

The Payment Service records a **demo-only simulated payment outcome** for an
authenticated user's pending booking. It does not connect to a real payment
gateway, handle card details, or move money.

## Architecture and consistency

- Auth issues JWTs; Payment validates the Auth contract (HS256, issuer
  `ticketrush-auth`, audience `ticketrush-api`, expiry, and UUID `sub`).
- Booking owns `bookings`; Payment owns `payments`.
- For the MVP, both tables use the existing PostgreSQL database. The Payment
  Service locks an owned booking row, reads its amount from PostgreSQL, records
  the outcome, and—on simulated success—changes the booking to `CONFIRMED` in
  the **same database transaction**.
- This shared-database transaction avoids a payment-success/booking-pending
  split without a distributed transaction or internal service credential. It
  deliberately couples Payment to the Booking schema and is not an
  independently deployable service boundary.
- The service has no published host port; clients use the API Gateway.

## API

All routes require `Authorization: Bearer <Auth JWT>`.

| Method and path | Behavior |
|---|---|
| `GET /health` | Checks PostgreSQL and the Booking table |
| `POST /api/payments` | Records a simulated success or failure for an owned booking |
| `GET /api/payments/my` | Lists each owned booking with its latest payment outcome, if any |
| `GET /api/payments/:bookingId` | Returns the owned booking status and latest payment |

### Simulate an outcome

```http
POST /api/payments
Authorization: Bearer <token>
Content-Type: application/json
Idempotency-Key: demo-payment-attempt-001

{
  "booking_id": "BOOKING_UUID",
  "outcome": "SUCCESS"
}
```

`outcome` must be `SUCCESS` or `FAILED`. The request does not accept an amount,
payment method, transaction reference, or user ID. Those values are selected
or derived by the service; amount always comes from the owned Booking record.

A first attempt returns 201, for example:

```json
{
  "success": true,
  "simulation": true,
  "replayed": false,
  "payment": {
    "id": "PAYMENT_UUID",
    "booking_id": "BOOKING_UUID",
    "user_id": "USER_UUID",
    "amount": "75.00",
    "status": "SUCCESS",
    "payment_method": "DEMO_SIMULATED",
    "transaction_reference": "SIM-SERVER_GENERATED_UUID",
    "created_at": "2026-01-01T12:00:00.000Z",
    "updated_at": "2026-01-01T12:00:00.000Z"
  },
  "booking": {
    "id": "BOOKING_UUID",
    "status": "CONFIRMED",
    "total_amount": "75.00"
  }
}
```

An exact retry with the same user's idempotency key, booking, and outcome
returns HTTP 200 with `replayed: true`. Reusing the key for a different booking
or outcome returns 409. Without a key, a later success attempt for a booking
already confirmed is rejected with 409.

### Failure and retry policy

A simulated `FAILED` attempt is recorded with status `FAILED`; the booking
remains `PENDING` and tickets remain reserved. The owner can retry with a new
idempotency key or cancel the booking through Booking Service, which restores
inventory once. A cancelled booking cannot be paid. A failed result is never
reported as a confirmed booking.

### Retrieve statuses

```http
GET /api/payments/my
Authorization: Bearer <token>
```

Response: `{ "success": true, "payments": [{ "booking_id": "...",
"booking_status": "PENDING", "payment": null }] }`. When attempts exist,
`payment` contains the latest attempt.

```http
GET /api/payments/BOOKING_UUID
Authorization: Bearer <token>
```

Returns `{ "success": true, "booking": { ... }, "payment": null }` before the
first attempt, or the latest payment record. Missing and non-owned bookings
both return 404.

Common errors: 400 invalid payload/UUID, 401 missing or invalid JWT, 404
missing/non-owned booking, 409 cancelled/already-confirmed booking or
idempotency conflict, 503 Payment Service unavailable through the Gateway.

## Database

The additive migration creates `payments` and a separate
`payment_schema_migrations` ledger. Each attempt stores UUID IDs, logical
booking/user UUIDs, database-derived `NUMERIC(20,2)` amount, status constrained
to `PENDING`, `SUCCESS`, or `FAILED`, `DEMO_SIMULATED` payment method, a
server-generated `SIM-` reference, optional idempotency key, and timestamps.

Unique `(user_id, idempotency_key)` prevents duplicate retries. A partial
unique index on `booking_id WHERE status = 'SUCCESS'` prevents more than one
successful payment for a booking. User and booking are logical references;
there are no cross-domain foreign keys. The migration does not reset or delete
existing database data.

## Configuration and Docker

Compose passes the root database credentials and `JWT_SECRET`; no real payment
credentials are used. For local execution, copy `.env.example` to `.env` and
provide the same DB/JWT values used by the other services:

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | No; defaults to 3004 | HTTP listener |
| `NODE_ENV` | No | Runtime mode |
| `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Unless `DATABASE_URL` is set | Existing PostgreSQL connection |
| `DB_PORT` | No; defaults to 5432 | PostgreSQL port |
| `DATABASE_URL` | Alternative to explicit DB fields | PostgreSQL connection string |
| `JWT_SECRET` | Yes; minimum 32 characters | Same Auth signing/verification secret |

Start and inspect the full stack from the repository root:

```sh
docker compose config --quiet
docker compose up --build -d --wait
docker compose ps
curl http://localhost:3000/api/payments/my
```

The final request should return 401 without a JWT, confirming Gateway routing.
Payment runs only on the private Compose network and starts after Booking is
healthy. It reuses the existing PostgreSQL named volume.

## Tests and limitations

Focused validation:

```sh
npm --prefix payment-service test
node --check payment-service/server.js
docker compose config --quiet
```

Payment and booking confirmation are atomic only because they share the
database. Payment requests are user-authenticated, but there is no payment
provider, refund, webhook, settlement, currency conversion, audit/reconciliation
process, or expiration for pending bookings. This service is a portfolio/demo
simulation and is **not production payment processing**.
