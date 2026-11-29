# TicketRush Catalog Service

The Catalog Service is a JavaScript/Express API for discovering and managing
event listings. It stores event records in PostgreSQL and validates the same
JWTs issued by the Auth Service for event mutations.

## Architecture

```text
React browser
  -> API Gateway: /api/events*
  -> Catalog Service: Express on internal port 3002
  -> PostgreSQL: events table in the existing database/volume
```

In Docker Compose the service joins the private default network and does not
publish a host port. The Gateway uses `http://catalog-service:3002`. The
frontend calls the Gateway through its existing Axios client and, in Docker,
the existing Nginx `/api/` proxy.

## Database

Catalog reuses the PostgreSQL container and database already used by Auth. It
adds only `events` and `catalog_schema_migrations`; it never alters the `users`
table. Startup applies versioned SQL migrations once. The existing named
PostgreSQL volume remains the persistence layer.

`events` stores UUID IDs, title, description, category, venue, city, a
timezone-aware event date, INR price (`NUMERIC(10,2)`), available ticket count,
optional poster URL, and timestamps. Price and inventory have database
constraints preventing negative values. Indexes support date ordering and
category/city filtering.

## Environment

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | No; defaults to `3002` | HTTP port |
| `NODE_ENV` | No | Runtime mode |
| `DATABASE_URL` | One of this or explicit DB variables | PostgreSQL connection string |
| `DB_HOST` | Required without `DATABASE_URL` | PostgreSQL hostname |
| `DB_PORT` | No; defaults to `5432` | PostgreSQL port |
| `DB_NAME` | Required without `DATABASE_URL` | Existing PostgreSQL database |
| `DB_USER` | Required without `DATABASE_URL` | Existing PostgreSQL role |
| `DB_PASSWORD` | Required without `DATABASE_URL` | Existing PostgreSQL role password |
| `JWT_SECRET` | Yes; minimum 32 characters | Shared Auth JWT verification secret |

Copy `.env.example` only for local, non-Compose development and fill in the
existing database credentials and shared JWT secret. Compose passes the root
`.env` values into the container; do not copy credentials into source files.

## API

Requests are made through `http://localhost:3000` (Gateway) in local
development or via the same-origin frontend URL in Docker.

### `GET /health`

Checks both the service and its database connection. Returns 200 when healthy
or 503 if the database check fails.

### `GET /api/events`

Returns `{ success, events, pagination }`. Query parameters:

| Parameter | Default | Validation/behavior |
|---|---:|---|
| `page` | `1` | Positive integer |
| `limit` | `20` | Integer from 1 to 100 |
| `category` | — | Case-insensitive exact match |
| `city` | — | Case-insensitive exact match |
| `search` | — | Case-insensitive substring match against title |
| `sort` | `event_date` | Currently only `event_date` |
| `order` | `asc` | `asc` or `desc` |

Example:

```sh
curl 'http://localhost:3000/api/events?category=Concerts&city=Mumbai&page=1&limit=5&order=asc'
```

### `GET /api/events/:id`

Returns `{ success, event }`. A malformed UUID returns 400 and a valid UUID
that does not exist returns 404.

### `POST /api/events`

Requires an Auth-issued JWT with the `admin` or `organizer` role. Required fields are
`title`, `description`, `category`, `venue`, `city`, `event_date`, `price`,
and `available_tickets`. `event_date` must be ISO 8601 with a timezone;
`poster_url` is optional and must be an HTTP(S) URL or null.

```sh
curl -X POST http://localhost:3000/api/events \
  -H 'Authorization: Bearer YOUR_JWT' \
  -H 'Content-Type: application/json' \
  -d '{
    "title":"Sample live event",
    "description":"A live music event.",
    "category":"Concerts",
    "venue":"Example Hall",
    "city":"Mumbai",
    "event_date":"2027-03-15T19:00:00+05:30",
    "price":750,
    "available_tickets":300
  }'
```

### `PUT /api/events/:id` and `DELETE /api/events/:id`

Both require the same admin/organizer Bearer JWT. PUT accepts one or more valid
event fields and returns the updated event. DELETE affects only the selected
event and returns 204; a missing ID returns 404. Customer and old roleless
tokens receive 403; unauthenticated requests receive 401.

Tokens must have been signed with the shared `JWT_SECRET`, issuer
`ticketrush-auth`, audience `ticketrush-api`, HS256, and a trusted `admin` or
`organizer` role. Auth obtains the role from the users table; signup cannot
assign it. See the root README's “Bootstrap the first administrator” section
for the one-time local bootstrap command.

## Docker and seed data

From the repository root, start the stack and seed once:

```sh
docker compose config --quiet
docker compose up --build -d --wait
docker compose exec catalog-service npm run seed
```

The seed command inserts ten realistic concerts, sports, theatre, and movie
events with fixed UUIDs. `ON CONFLICT DO NOTHING` makes it repeatable without
duplicates or overwriting edited records. Seeding is explicit and is not run
on container startup. Do not remove the existing database volume.

## Tests

Run Catalog's isolated validation and authorization tests from the repository
root with:

```sh
npm --prefix catalog-service test
```

API integration checks can use the Gateway URLs above. Use a disposable event
record for create/update/delete checks and remove it afterward. The project does
not yet include a dedicated disposable PostgreSQL test database.

## Limitations

- Role claims are stateless until token expiry; role changes do not revoke
  already-issued tokens. Keep Auth and service secrets private.
- Booking Service uses conditional transactional updates against the shared
  `events.available_tickets` column to reserve and restore inventory. Payment
  processing and payment-state management are owned by the separate
  simulated Payment Service.
- The service shares Auth's PostgreSQL database and credentials, rather than a
  separately provisioned database/role.
- This Compose configuration is for local development, not production
  deployment or horizontal scaling.
