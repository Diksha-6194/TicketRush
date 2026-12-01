# TicketRush: Events, Booking, and Demo Payments

TicketRush is a JavaScript microservices ticket-booking MVP. It runs a React
frontend, Express API Gateway, Auth Service, Catalog Service, Booking Service,
Payment Service, and PostgreSQL. Payment outcomes are explicitly simulated;
there is no real payment gateway. Redis and RabbitMQ are not implemented.

## Project overview

TicketRush demonstrates the main journey of discovering events, reserving
available tickets, and confirming a booking through a clearly labeled payment
simulation. It is a portfolio and local-development project, not a production
ticketing or payment platform.

### Main features

- Signup, login, and JWT-protected profile access.
- Live PostgreSQL-backed event browsing, search, filters, and event details.
- Public event browsing and admin/organizer-only event create/update/delete.
- Owner-scoped bookings with transactional inventory reservation and
  cancellation.
- Simulated payment success/failure and booking confirmation; no card data or
  real money is processed.
- Responsive React frontend served by Nginx in Docker Compose.

### Technology stack

- JavaScript, Node.js, and Express for the Gateway and services.
- React, Vite, React Router, and Axios for the frontend.
- PostgreSQL for Auth, Catalog, Booking, and simulated Payment data.
- Docker Compose and Nginx for the local containerized stack.

## Architecture

```mermaid
flowchart LR
  browser["Browser"]
  frontend["React + Vite frontend<br/>Nginx in Docker"]
  gateway["Express API Gateway"]
  auth["Auth Service<br/>JWT + bcryptjs"]
  catalog["Catalog Service"]
  booking["Booking Service"]
  payment["Payment Service<br/>simulated outcomes only"]
  db[("PostgreSQL<br/>named volume: auth_db_data")]

  browser -->|"8080 Docker / 5173 Vite"| frontend
  frontend -->|"/api requests"| gateway
  gateway -->|"/api/auth"| auth
  gateway -->|"/api/events"| catalog
  gateway -->|"/api/bookings"| booking
  gateway -->|"/api/payments"| payment
  auth -->|users| db
  catalog -->|events| db
  booking -->|"bookings + atomic inventory reservation"| db
  payment -->|"payments + booking confirmation transaction"| db
```

The Gateway forwards Auth, Catalog, Booking, and Payment requests without
parsing their JSON bodies. The data-owning services use separate tables and
migration ledgers in the existing PostgreSQL database/volume. Booking reads
Catalog's `events` table to reserve inventory. For the demo, Payment locks and
updates the Booking row in the same PostgreSQL transaction as its payment
record, so a simulated success and booking confirmation commit together.
These shared-database couplings are intentional MVP trade-offs.

## Folder structure

```text
api-gateway/
  src/middleware/rate-limiter.js
  Dockerfile
  server.js
  .env.example
auth-service/
  src/config/db.js
  src/controllers/auth.controller.js
  src/db/migrations/001_create_users.sql
  src/db/migrations/002_add_user_roles.sql
  src/db/run-migrations.js
  src/middleware/
  src/routes/auth.routes.js
  src/scripts/bootstrap-admin.js
  src/services/auth.service.js
  Dockerfile
  server.js
  .env.example
catalog-service/
  src/config/db.js
  src/controllers/event.controller.js
  src/db/migrations/001_create_events.sql
  src/middleware/
  src/routes/event.routes.js
  src/services/
  Dockerfile
  server.js
  .env.example
booking-service/
  src/config/db.js
  src/controllers/booking.controller.js
  src/db/migrations/001_create_bookings.sql
  src/middleware/
  src/routes/booking.routes.js
  src/services/
  Dockerfile
  server.js
  .env.example
payment-service/
  src/config/db.js
  src/controllers/payment.controller.js
  src/db/migrations/001_create_payments.sql
  src/middleware/
  src/routes/payment.routes.js
  src/services/
  Dockerfile
  server.js
  .env.example
frontend/
  src/components/
  src/context/AuthContext.jsx
  src/data/events.js
  src/pages/
  src/services/
  Dockerfile
  nginx.conf
  .env.example
scripts/
  smoke-test.js
docker-compose.yml
.env.example
```

## Prerequisites

- Docker Desktop with the Compose plugin
- Node.js 18 or newer for running the smoke test locally
- Node.js 20.19+ or 22.12+ for Vite 8 development
- Ports 3000, 3001, 5432, and 8080 available, unless changed in `.env`;
  Catalog, Booking, and Payment are internal-only

## Environment variables

Compose reads only the root `.env` file (or variables exported in the shell);
it does not load the service-local `.env` files. Create the root file without
overwriting an existing one:

```sh
cp -n .env.example .env
```

Set the blank `POSTGRES_PASSWORD` and `JWT_SECRET` values before starting
Compose. Generate a JWT signing secret locally with `openssl rand -base64 48`.
Use a strong database password for a new volume. For an existing
`auth_db_data` volume, configure the password currently used by its PostgreSQL
role; changing `POSTGRES_PASSWORD` does not rotate credentials in an initialized
volume. Do not remove the volume to resolve a credential mismatch.

The Compose file requires the database user, password, database name, JWT
secret, and CORS origin list. It fails during configuration if a required value
is missing. Never commit `.env` files or put real credentials in an example
file. The example files contain empty secret values.

| Variable | Used by | Requirement/default | Purpose |
|---|---|---|---|
| `POSTGRES_USER` | PostgreSQL/Auth | Required; example `auth_user` | Database user |
| `POSTGRES_PASSWORD` | PostgreSQL/Auth | Required; no default | Database password |
| `POSTGRES_DB` | PostgreSQL/Auth | Required; example `auth_db` | Database name |
| `POSTGRES_PORT` | Compose | `5432` | Host port for PostgreSQL |
| `AUTH_SERVICE_PORT` | Compose | `3001` | Host port for Auth Service |
| `GATEWAY_PORT` | Compose | `3000` | Host port for API Gateway |
| `FRONTEND_PORT` | Compose | `8080` | Host port for the Nginx-served frontend |
| `JWT_SECRET` | Auth, Catalog, Booking, and Payment | Required; no default | Shared signing/verification secret; minimum 32 characters |
| `JWT_EXPIRES_IN` | Auth Service | `1h` | JWT lifetime accepted by `jsonwebtoken` |
| `CORS_ORIGIN` | Gateway and Auth | Required; example contains local origins | Comma-separated exact allowed origins; wildcard is unsupported |
| `RATE_LIMIT_MAX` | API Gateway | `100` | Requests per client per 15-minute window |
| `AUTH_SERVICE_URL` | Gateway | `http://localhost:3001` locally | Auth upstream URL; Compose sets `http://auth-service:3001` |
| `CATALOG_SERVICE_URL` | Gateway | `http://localhost:3002` locally | Catalog upstream URL; Compose sets `http://catalog-service:3002` |
| `BOOKING_SERVICE_URL` | Gateway | `http://localhost:3003` locally | Booking upstream URL; Compose sets `http://booking-service:3003` |
| `PAYMENT_SERVICE_URL` | Gateway | `http://localhost:3004` locally | Payment upstream URL; Compose sets `http://payment-service:3004` |
| `VITE_API_BASE_URL` | Frontend | `http://localhost:3000` in Vite; `/` in Compose | Browser-visible API base URL |

The development CORS origins are `http://localhost:5173` (Vite) and
`http://localhost:8080` (the Compose frontend). Add only origins that should
read API responses. CORS credentials are not enabled. For direct local
development, use the service examples; Auth Service accepts either
`DATABASE_URL` or the explicit `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and
`DB_PASSWORD` values. Catalog Service accepts the same database configuration
and the shared `JWT_SECRET`. Booking and Payment use the same DB configuration
and JWT contract. Payment intentionally uses the Booking table transactionally
for this simulated MVP. Compose shares the existing database and credentials;
each service adds its own tables without altering Auth tables.

## Start with Docker Compose

```sh
cp -n .env.example .env
docker compose config --quiet
docker compose up --build -d --wait
docker compose ps
```

All published ports bind to `127.0.0.1`. Catalog, Booking, and Payment have no
published host ports.
The frontend and Gateway share a
dedicated Compose network; the Gateway trusts forwarded client IPs only from
the frontend container's fixed address on that network. Wait for `auth-db`,
`auth-service`, `catalog-service`, `booking-service`, `payment-service`,
`api-gateway`, and `frontend` to report `healthy`. Payment starts after Booking
is healthy; the Gateway starts after all upstreams are healthy.

### Bootstrap the first administrator

Sign up the account that should manage events, then run this local-only command
once while no administrator exists:

```sh
docker compose exec auth-service npm run bootstrap-admin -- --email admin@example.com
```

The script promotes only that existing `customer` account, uses a transaction
and database advisory lock, and refuses to run if an administrator already
exists. There is no public admin-registration endpoint, and signup rejects any
request that includes a `role` field.
Existing accounts receive the safe `customer` default from the additive Auth
migration; no account is elevated automatically. When running Auth outside
Compose, configure its service-local `.env` and use
`npm --prefix auth-service run bootstrap-admin -- --email admin@example.com`.
Organizer-role assignments are also restricted to trusted operator access;
there is no public role-management endpoint.

```sh
curl http://localhost:3000/health
curl http://localhost:3001/health
curl http://localhost:3000/api/events
curl http://localhost:3000/api/payments/my
```

The last request returns 401 without a JWT, confirming Payment Gateway routing.

Seed ten deterministic sample events explicitly after startup:

```sh
docker compose exec catalog-service npm run seed
```

The seed inserts records with fixed UUIDs and demo poster URLs. Repeating it
does not duplicate records or overwrite existing event data; it fills a missing
poster URL on a sample event. Compose does not run it automatically.

Open the frontend at [http://localhost:8080](http://localhost:8080). In Docker,
the browser calls the same origin and Nginx forwards `/api/*` to the Gateway
container. Browser-side JavaScript never uses Docker service names.

### Event poster images

The sample event posters use illustrative images from Wikimedia Commons. The
site's **Image credits** footer link lists each source and its license. If an
image URL fails, the event artwork falls back to its category illustration.

To copy the sample images into an existing Azure Storage account, set
`AZURE_STORAGE_CONNECTION_STRING` in the root `.env` locally (never commit or
share the value). Optionally set `AZURE_STORAGE_CONTAINER` and
`AZURE_STORAGE_PUBLIC_BASE_URL`; the latter must be an HTTPS URL for the public
container or its CDN and must not contain a query string. Then run:

```sh
npm --prefix catalog-service run upload:posters
```

The upload command downloads the curated source images, uploads them to the
named container, and updates the ten sample event records to use their Azure
URLs. It creates the container with blob-level public read access if it does
not exist; an existing container must already have blob-level public read
access. The script will not change an existing container's access policy.
Azure account-level anonymous blob
access must be enabled. Uploading and serving blobs may incur Azure charges.

The `auth_db_data` named volume preserves PostgreSQL data across container
restarts and rebuilds. The network/port changes may recreate containers, but
do not remove or reinitialize this volume. Do not use `docker compose down -v`
if you need to keep the data.

## Screenshots

No application screenshots are currently checked into the repository. Add
captures here after review at desktop and mobile sizes; use seeded event data
and avoid including credentials, access tokens, or real personal information.

## API endpoints

All Auth endpoints are available directly on port 3001 and through the Gateway
on port 3000. Responses contain a `success` boolean and do not expose password
hashes.

### Health

`GET /health` — returns HTTP 200 when the service can serve requests. Auth
Service checks its PostgreSQL connection and returns 503 when the database is
unavailable.

### Sign up

`POST /api/auth/signup`

```sh
curl -X POST http://localhost:3000/api/auth/signup \
  -H 'Content-Type: application/json' \
  -d '{"name":"Avery Student","email":"avery@example.com","password":"YOUR_PASSWORD"}'
```

Returns HTTP 201 and a user object and JWT. Name is required and limited to 100
characters; email must be valid; password must be at least 8 characters and at
most 72 UTF-8 bytes. Duplicate email returns HTTP 409.

```json
{
  "success": true,
  "message": "User registered successfully",
  "user": {
    "id": "a UUID",
    "name": "Avery Student",
    "email": "avery@example.com",
    "role": "customer",
    "created_at": "a timestamp"
  },
  "token": "a signed JWT",
  "expiresIn": "1h"
}
```

### Log in

`POST /api/auth/login`

```sh
curl -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"avery@example.com","password":"YOUR_PASSWORD"}'
```

Returns HTTP 200 and a JWT for valid credentials. Invalid credentials return
HTTP 401 without revealing whether the email exists.

### Current user

`GET /api/auth/me` — requires the access token from signup or login:

```sh
curl http://localhost:3000/api/auth/me \
  -H 'Authorization: Bearer YOUR_JWT'
```

Returns the current user's public profile. Missing, invalid, or expired tokens
return HTTP 401.

### Catalog events

The Catalog API is available through the Gateway on port 3000. Event listings
are stored in PostgreSQL and can be filtered and paginated:

| Method and path | Access | Behavior |
|---|---|---|
| `GET /api/events` | Public | Paginated events; optional `page`, `limit`, `category`, `city`, `search`, `sort=event_date`, and `order=asc\|desc` |
| `GET /api/events/:id` | Public | Get an event by UUID |
| `POST /api/events` | Admin or organizer Bearer JWT | Create an event |
| `PUT /api/events/:id` | Admin or organizer Bearer JWT | Update one or more provided fields |
| `DELETE /api/events/:id` | Admin or organizer Bearer JWT | Delete only the selected event; returns 204 |
| `GET /health` | Direct/internal | Checks Catalog service and database connectivity |

Creation, update, and deletion require a valid Auth-issued JWT using the shared
secret, issuer (`ticketrush-auth`), audience (`ticketrush-api`), and a trusted
`admin` or `organizer` role. Old tokens without a role and customer tokens are
denied with HTTP 403. The event API does not reserve tickets or decrement
inventory; reservations are handled by Booking. Invalid UUIDs return 400,
valid but missing IDs return 404, and invalid event input returns 400.

**Verification status:** Live admin event create/update/delete through the API
Gateway remains pending. The Catalog authorization unit tests use an isolated
in-memory controller and do not count as end-to-end admin CRUD verification.

### Bookings

Booking is available through the Gateway at `http://localhost:3000/api/bookings`.
All endpoints require an Auth-issued JWT. Booking trusts the token's signed
`sub` claim as the user UUID; it never accepts ownership identity from the
request body.

| Method and path | Behavior |
|---|---|
| `POST /api/bookings` | Reserve tickets and create a `PENDING` booking |
| `GET /api/bookings/my` | List the authenticated user's bookings with event details |
| `GET /api/bookings/:id` | Get a booking owned by the authenticated user |
| `POST /api/bookings/:id/cancel` | Cancel a pending booking and restore inventory |
| `GET /health` | Direct/internal health check, including PostgreSQL |

Create a booking using the event UUID and desired positive integer quantity.
The price is read from the database, never from the client. An optional
`Idempotency-Key` header makes retries of the same user's request safe; reusing
the key with different event or quantity returns `409`.

```sh
curl -X POST http://localhost:3000/api/bookings \
  -H 'Authorization: Bearer YOUR_JWT' \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: booking-attempt-001' \
  -d '{"event_id":"EVENT_UUID","quantity":2}'
```

Successful creation returns HTTP 201 and a booking with `status: "PENDING"`,
the calculated `total_amount`, and joined event details. An exact idempotent
retry returns HTTP 200 with `replayed: true`. Insufficient inventory or a past
event returns HTTP 409; a missing event returns HTTP 404.

```sh
curl http://localhost:3000/api/bookings/my \
  -H 'Authorization: Bearer YOUR_JWT'
curl http://localhost:3000/api/bookings/BOOKING_UUID \
  -H 'Authorization: Bearer YOUR_JWT'
curl -X POST http://localhost:3000/api/bookings/BOOKING_UUID/cancel \
  -H 'Authorization: Bearer YOUR_JWT'
```

Only the owner can read or cancel a booking. Cancellation is limited to
`PENDING` bookings; the inventory increment and status transition occur in one
transaction and cannot be applied twice. Only a successful demo payment
confirms a booking. Booking validates JWTs statelessly; account deletion does
not revoke an issued token before expiry. Catalog's current authenticated CRUD
can still edit `available_tickets`, so avoid manual inventory changes while
reservations are pending. Restrict inventory writes to the booking workflow
before production use.

### Demo payments

Payment is a **simulation**, not a real payment gateway. It accepts no card
details and charges no money. All endpoints require an Auth-issued JWT and are
available through the Gateway on port 3000:

| Method and path | Behavior |
|---|---|
| `POST /api/payments` | Record a simulated `SUCCESS` or `FAILED` result for an owned booking |
| `GET /api/payments/my` | List each owned booking with its latest payment status |
| `GET /api/payments/:bookingId` | Retrieve an owned booking's status and latest payment |
| `GET /health` | Direct/internal Payment and database health |

The client sends only the booking ID and chosen simulation outcome. Payment
loads the amount and owner from the locked booking row; client-supplied amount,
payment method, transaction reference, and user ID are rejected.

```sh
curl -X POST http://localhost:3000/api/payments \
  -H 'Authorization: Bearer YOUR_JWT' \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: demo-payment-attempt-001' \
  -d '{"booking_id":"BOOKING_UUID","outcome":"SUCCESS"}'
```

Simulated success records a `DEMO_SIMULATED` payment and changes a `PENDING`
booking to `CONFIRMED` in one PostgreSQL transaction. Simulated failure
records `FAILED` and leaves the booking `PENDING` for retry or cancellation;
it never reports confirmation. An exact idempotent retry returns the existing
attempt; a successful payment cannot be duplicated. A cancelled booking cannot
be paid.

```sh
curl http://localhost:3000/api/payments/my \
  -H 'Authorization: Bearer YOUR_JWT'
curl http://localhost:3000/api/payments/BOOKING_UUID \
  -H 'Authorization: Bearer YOUR_JWT'
```

The Payment Service directly updates the Booking table inside the same
database transaction for this MVP. This preserves state consistency but couples
the services to one schema/database. There is no real payment processing,
refund, webhook, settlement, or payment-provider integration.

### Common status codes

| Status | Meaning |
|---|---|
| `200` | Health check, login/profile, or idempotent replay succeeded |
| `201` | Signup, booking, or simulated payment attempt was recorded |
| `400` | Invalid input or malformed JSON |
| `401` | Invalid credentials or missing/invalid/expired JWT |
| `403` | Authenticated user lacks the role required for a Catalog write |
| `409` | Email exists, booking/payment state conflict, insufficient tickets, or idempotency key conflict |
| `413` | Request body exceeds the JSON parser limit |
| `429` | Gateway rate limit exceeded |
| `503` | An upstream service is unavailable through the Gateway, or a service database is unhealthy |
| `500` | Unexpected server error |

## JWT authentication flow

1. A client submits signup or login credentials.
2. The Auth Service stores only a bcryptjs password hash (cost 12) and returns
   a signed JWT with a configurable expiration. Its `role` claim comes from
   the database user record; signup cannot assign it.
3. The client sends the token in `Authorization: Bearer <token>`.
4. Auth middleware verifies the signature, issuer, audience, and expiration.
   Catalog additionally checks the signed role for event mutations.
5. `/api/auth/me` loads and returns the matching public user record.

## PostgreSQL schema and migrations

`users` has a UUID primary key, name, unique email, `password_hash`, a
constrained role (`customer`, `organizer`, or `admin`), and timestamps. The
additive role migration defaults all existing users to `customer`. SQL
migrations are version-controlled in
`auth-service/src/db/migrations/`. Startup records applied filenames in
`schema_migrations` and runs each migration once. The initial migration uses
`CREATE TABLE IF NOT EXISTS`, so it leaves an existing compatible `users`
table and its data in place.

Catalog adds an `events` table and a separate `catalog_schema_migrations`
ledger in the same PostgreSQL database. The migration includes UUID IDs,
timezone-aware event dates, non-negative price and inventory constraints, and
indexes for date, category, city, and title. It does not modify Auth tables or
data and runs once when Catalog starts.

Booking adds a `bookings` table and its own `booking_schema_migrations` ledger.
Bookings keep logical UUID references to users and events rather than
cross-domain foreign keys. A conditional `UPDATE events ... WHERE
available_tickets >= quantity` and booking insertion run in one PostgreSQL
transaction. Cancellation locks the booking row and restores inventory in the
same transaction as the status transition. These migrations are additive and
do not reset or alter the existing Auth or Catalog data.

Payment adds a `payments` table and its own `payment_schema_migrations` ledger.
It stores only demo outcomes. A partial unique index prevents more than one
successful payment per booking. On simulated success, Payment updates the
owned pending booking to `CONFIRMED` and records `SUCCESS` in the same
PostgreSQL transaction. A simulated failure leaves it `PENDING`, so the owner
may retry or cancel; cancellation restores inventory through Booking only.

## Gateway behavior

The Gateway's `AUTH_SERVICE_URL`, `CATALOG_SERVICE_URL`,
`BOOKING_SERVICE_URL`, and `PAYMENT_SERVICE_URL` are configurable. Compose resolves the service names on
its private network; direct local development uses `localhost` with the
respective service ports. Proxies run before `express.json()` so incoming body
streams are preserved. Upstream timeouts are bounded; unavailable services
return HTTP 503. Gateway requests are logged with Morgan and limited to 100
requests per client per 15 minutes by default.

## Run and test services independently

After `docker compose up --build -d`, Auth Service is directly available at
`http://localhost:3001` and Gateway at `http://localhost:3000`. Booking and
Payment are available through the Gateway; their container ports are
internal-only.

### Safe validation

These focused tests and checks do not create accounts, bookings, or payment
records:

```sh
npm --prefix auth-service test
npm --prefix api-gateway test
npm --prefix catalog-service test
npm --prefix booking-service test
npm --prefix payment-service test
npm --prefix frontend run build
docker compose config --quiet
```

The Auth unit tests cover role claims and guarded bootstrap behavior; they do
not replace a database-backed login/role JWT check. Its health endpoint and
unauthenticated `/api/auth/me` response can be checked without creating
persistent users; the latter should return 401. The service unit tests do not
replace database-backed transaction or concurrency tests.

To run a Node process outside Docker, install that service's dependencies and
provide its local `.env`. Run each service in a separate terminal:

```sh
# Terminal 1
cd auth-service
npm ci
npm run dev

# Terminal 2
cd api-gateway
npm ci
npm run dev

# Terminal 3 (requires the Booking schema)
cd payment-service
npm ci
npm run dev
```

The Auth role and Catalog authorization suites use isolated mocks and an
in-memory HTTP server. Run them with:

```sh
npm --prefix auth-service test
npm --prefix catalog-service test
npm --prefix api-gateway test
```

These suites cover trusted Auth role claims, one-time bootstrap behavior,
Catalog write authorization, and Gateway unavailable-upstream responses. The
root `npm test` smoke script creates two uniquely named Auth accounts and
removes only those accounts in a `finally` cleanup, matching the generated
account ID and email when available. It requires the Auth Service dependencies
on the host for PostgreSQL access and the root `.env` database settings, or a
`SMOKE_TEST_DATABASE_URL` override. Install the dependencies with
`npm --prefix auth-service ci` before running the root smoke test. Cleanup
errors are reported and make the command exit non-zero; inspect the database
before rerunning if cleanup fails.

Useful Compose commands:

```sh
docker compose logs -f auth-db auth-service catalog-service booking-service payment-service api-gateway
docker compose restart auth-db auth-service catalog-service booking-service payment-service api-gateway
docker compose ps
```

### Frontend development server

From the repository root:

```sh
cp frontend/.env.example frontend/.env
npm --prefix frontend ci
npm --prefix frontend run dev -- --host 127.0.0.1
```

Open [http://localhost:5173](http://localhost:5173). Vite reads
`VITE_API_BASE_URL=http://localhost:3000` from `frontend/.env`. The root
`CORS_ORIGIN` allowlist must include `http://localhost:5173`; the checked-in
example includes it. `http://localhost:8080` is also allowed for the
same-machine Docker frontend/API setup.
Build the static frontend with `npm --prefix frontend run build`.

The root `npm test` command exercises the backend directly and through the
Gateway, then cleans up only accounts created by that invocation.
Frontend-specific setup and demo instructions are in
[`frontend/README.md`](./frontend/README.md).

## Frontend authentication notes

The frontend uses `AuthContext` to hold the authenticated profile, restores a
saved session by calling `/api/auth/me`, and clears invalid/expired sessions
after a `401`. A successful login uses the backend's real JWT response. Signup
does not store the token; it confirms the server response and directs the user
to sign in.

For this local demo, the access token is stored in `localStorage` so a page
refresh can restore the session. This is **not production-secure**: JavaScript
running on the page can access it. Production authentication should use a
backend-supported `HttpOnly`, `Secure`, `SameSite` cookie and an appropriate
CSRF strategy; this project does not add cookie or refresh-token infrastructure.

The frontend loads live Catalog data through the Gateway. Event details create
real pending bookings, and checkout calls Payment for an explicitly simulated
success or failure. My Bookings shows event, booking, and payment status and
allows eligible pending bookings to be cancelled. No real payment processing
occurs.

## Troubleshooting

- **Port already in use:** change `GATEWAY_PORT`, `AUTH_SERVICE_PORT`, or
  `POSTGRES_PORT` in the root `.env`; these ports bind to loopback, while
  container-to-container ports remain 3000, 3001, and 5432.
- **Auth Service does not start:** inspect `docker compose logs auth-service`.
  Confirm PostgreSQL is healthy, the root `.env` has a matching database
  password, and `JWT_SECRET` is at least 32 characters.
- **Gateway returns 503:** check `docker compose ps` and
  `docker compose logs auth-service catalog-service booking-service payment-service api-gateway`. Compose uses
  service names as upstream hostnames, not `localhost`.
- **Direct Auth Service cannot connect to PostgreSQL:** verify its local
  `DATABASE_URL` points to the host port and credentials in use.
- **Existing database password differs from configuration:** set
  `POSTGRES_PASSWORD` to the password for the existing initialized database.
  PostgreSQL's initialization variables do not change an existing volume's
  password automatically. A password rotation requires changing the database
  role and the application configuration together; do not delete the volume.
- **Signup returns 409:** that normalized email already exists; choose another
  email or log in.
- **Token rejected:** send the exact `Bearer <token>` header and use the same
  `JWT_SECRET` that signed it.
- **Keep database data:** restart/rebuild Compose services without removing the
  volume; avoid `docker compose down -v`.
- **Production security:** Compose is a local-development setup, not a
  production deployment. It does not configure TLS termination, a secrets
  manager, production monitoring, or a production session/cookie strategy.
  The in-memory rate limiter is also per-process, not a shared production
  limiter. Review dependency advisories with `npm audit` in each Node project
  before release.

## Future work

Replace the simulated Payment Service with a provider adapter only after
adding production-grade secrets, webhook verification, reconciliation,
refunds, and deployment controls. Redis and RabbitMQ can be introduced when
caching or asynchronous event delivery is needed. Booking and Payment currently
share the PostgreSQL database with Catalog to preserve MVP transactions.

## End-to-end user journey

1. The frontend sends signup/login requests through the Gateway to Auth;
   successful login returns a JWT that the demo stores in `localStorage`.
2. The browser sends the JWT on protected requests. The Gateway routes event
   browsing to Catalog and reservation requests to Booking.
3. Booking reserves event inventory and creates a pending booking in a
   PostgreSQL transaction.
4. Checkout submits a simulated outcome to Payment. A successful simulation
   confirms the booking transactionally; no money is moved.
