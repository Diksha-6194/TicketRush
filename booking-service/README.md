# TicketRush Booking Service

The Booking Service is an Express API for authenticated ticket reservations,
owner-scoped booking reads, and cancellation of pending bookings. It shares the
existing PostgreSQL database with Auth and Catalog for the MVP.

## Architecture

- Auth issues JWTs; Booking validates the signature, HS256 algorithm, issuer
  (`ticketrush-auth`), audience (`ticketrush-api`), expiration, and UUID `sub`.
- Catalog owns the `events` table. Booking reads and conditionally updates event
  inventory directly so inventory decrement and booking insertion can commit
  or roll back together.
- Booking owns the `bookings` table and the separate
  `booking_schema_migrations` migration ledger.
- The API Gateway proxies `/api/bookings` to this service. The service listens
  on port 3003 inside Docker and has no published host port.

Direct access to Catalog's table is an intentional MVP trade-off: it provides
one PostgreSQL transaction for inventory safety, but couples Booking to the
Catalog schema and shared database. A future service-boundary design should
move reservation into a Catalog-owned transactional API or use a durable
reservation/event workflow.

## APIs

All booking endpoints require `Authorization: Bearer <Auth JWT>`. Ownership
always comes from the signed JWT subject, never a request-supplied user ID.

| Method and path | Success | Behavior |
|---|---:|---|
| `GET /health` | 200 | Checks PostgreSQL and the Catalog `events` table |
| `POST /api/bookings` | 201 | Creates a `PENDING` booking and reserves inventory |
| `GET /api/bookings/my` | 200 | Lists the authenticated user's bookings with event details |
| `GET /api/bookings/:id` | 200 | Reads an owned booking; other users receive 404 |
| `POST /api/bookings/:id/cancel` | 200 | Cancels an owned pending booking and restores inventory |

### Create a booking

```http
POST /api/bookings
Authorization: Bearer <token>
Content-Type: application/json
Idempotency-Key: optional-key-up-to-128-visible-ASCII-characters

{
  "event_id": "EVENT_UUID",
  "quantity": 2
}
```

The price is loaded from PostgreSQL; client-supplied price, user ID, or any
unknown field is rejected. A new request returns 201:

```json
{
  "success": true,
  "booking": {
    "id": "BOOKING_UUID",
    "event_id": "EVENT_UUID",
    "event_title": "Sample Event",
    "venue": "Sample Venue",
    "city": "Sample City",
    "event_date": "2030-01-01T20:00:00.000Z",
    "quantity": 2,
    "total_amount": "120.00",
    "status": "PENDING",
    "created_at": "2030-01-01T12:00:00.000Z",
    "updated_at": "2030-01-01T12:00:00.000Z"
  }
}
```

An exact retry with the same user's `Idempotency-Key`, event, and quantity
returns 200 with `"replayed": true`. Reusing that key for a different request
returns 409. Without a key, clients should not blindly retry after an unknown
network outcome.

### List, read, and cancel

```http
GET /api/bookings/my
Authorization: Bearer <token>
```

Response: `{ "success": true, "bookings": [ ...booking objects... ] }`.

```http
GET /api/bookings/BOOKING_UUID
Authorization: Bearer <token>
```

Response: `{ "success": true, "booking": { ...booking object... } }`.
Unknown or non-owned IDs both return 404 to avoid disclosing another user's
booking.

```http
POST /api/bookings/BOOKING_UUID/cancel
Authorization: Bearer <token>
```

Cancellation returns the updated booking with `status: "CANCELLED"`. Only
`PENDING` bookings can be cancelled; a second cancellation returns 409 and
cannot restore tickets again.

Important errors include 400 for malformed IDs/input, 401 for missing or
invalid JWTs, 404 for missing events/bookings, 409 for past events, unavailable
inventory, idempotency conflicts, or non-cancellable bookings, 413 for an
oversized JSON body, and 503 from the Gateway if this service is unavailable.

## Database and inventory safety

The additive migration creates:

- `bookings`: UUID ID, logical `user_id` and `event_id`, positive integer
  quantity, non-negative `NUMERIC(20,2)` total, status constrained to
  `PENDING`, `CONFIRMED`, or `CANCELLED`, optional idempotency key, timestamps.
- Indexes for user booking history, event ID, and status.
- Unique `(user_id, idempotency_key)` constraint; multiple `NULL` keys are
  allowed.
- `booking_schema_migrations`: separate ledger; no Auth table or existing
  Catalog data is changed.

User and event UUIDs are logical references; there are no cross-domain foreign
keys. Event details for reads use a `LEFT JOIN`, so an event removed from
Catalog does not erase the booking.

Booking creation uses a conditional PostgreSQL update which decrements only
when the event exists, is not in the past, and has enough tickets. It then
inserts the booking in the same transaction. Competing updates serialize on
the event row, preventing overselling; any booking insert error rolls back the
inventory decrement. Cancellation locks the owned booking row, checks that it
is still `PENDING`, increments event inventory, and changes status in one
transaction. Concurrent/double cancellation cannot restore the same booking
twice.

## Configuration

In Compose, the service uses the root `.env` values passed through
`docker-compose.yml`; do not commit real secrets. For local execution, copy
`.env.example` to `.env` and set values privately:

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | No; defaults to 3003 | HTTP listener |
| `NODE_ENV` | No | Runtime mode |
| `DB_HOST` | Unless `DATABASE_URL` is set | PostgreSQL hostname |
| `DB_PORT` | No; defaults to 5432 | PostgreSQL port |
| `DB_NAME` | Unless `DATABASE_URL` is set | Existing database name |
| `DB_USER` | Unless `DATABASE_URL` is set | Existing PostgreSQL role |
| `DB_PASSWORD` | Unless `DATABASE_URL` is set | Existing PostgreSQL role password |
| `DATABASE_URL` | Alternative to explicit DB fields | PostgreSQL connection string |
| `JWT_SECRET` | Yes; minimum 32 characters | Same secret used by Auth |

Never rotate or replace the password for an initialized database by editing
Compose configuration alone. The DB role and service credentials must match.

## Docker

From the repository root:

```sh
docker compose config --quiet
docker compose up --build -d --wait booking-service api-gateway
docker compose ps
curl http://localhost:3000/api/bookings/my
```

The final curl should return 401 without a JWT, confirming Gateway routing.
Booking has a Docker health check at `/health`; Compose waits for PostgreSQL
and Catalog health before starting it. Its migration is additive and runs at
startup. The existing PostgreSQL named volume is reused; do not use
`docker compose down -v` to manage this service.

## Tests

Run focused, non-destructive validation from the repository root:

```sh
npm --prefix booking-service test
node --check booking-service/server.js
docker compose config --quiet
```

The unit tests cover request validation. API integration, concurrent inventory
reservations, and cancellation checks require a running local stack and test
records; do not run them against a database whose records must remain
untouched.

## Current limitations

- Booking and Catalog share the PostgreSQL database and Booking reads/updates
  Catalog-owned `events` directly; this is not independently deployable data
  ownership.
- `PENDING` bookings have no expiration/reaper and no payment or confirmation
  workflow. A pending booking reserves tickets until manually cancelled.
- JWTs are validated statelessly; deleting or disabling an Auth account does not
  revoke an already-issued token before expiry.
- Catalog's authenticated CRUD currently permits editing `available_tickets`.
  The conditional Booking transaction prevents concurrent Booking requests from
  overselling, but manual Catalog inventory changes can invalidate assumptions
  used by later cancellations. Restrict inventory writes to the reservation
  workflow before treating the inventory as authoritative in production.
- There is no admin booking-management API, refund handling, distributed
  reservation workflow, or event snapshot. Event title/date/venue details
  reflect current Catalog data.
- `GET /api/bookings/my` is not paginated.
- Booking and checkout are integrated in the frontend; authenticated end-to-end
  verification requires a test account and disposable booking data.
