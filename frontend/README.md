# TicketRush Frontend

The TicketRush frontend is a responsive React + Vite single-page application.
It uses JavaScript/JSX, Tailwind CSS 4, React Router, Axios, Lucide icons, and
Sonner notifications. Signup, login, event discovery, booking, simulated
payments, and booking history use the real service APIs through the API
Gateway. Payment outcomes are a demo simulation; no real charge is made.

## Architecture

- **Vite development:** browser at `http://localhost:5173` sends API requests
  to the browser-accessible Gateway at `http://localhost:3000`.
- **Docker:** Nginx serves the built SPA on `http://localhost:8080` and proxies
  `/api/*` to the Gateway over the private Compose network. Docker service
  names are only used by Nginx, never by browser JavaScript.
- **AuthContext:** loads a saved token at startup, verifies it with
  `GET /api/auth/me`, and supplies profile/session state to protected routes.
- **Catalog:** `src/services/catalogService.js` requests `/api/events` through
  the shared Axios client; the browser never connects directly to Catalog or
  PostgreSQL.
- **Booking:** event detail pages create pending reservations with
  `Idempotency-Key`; the user's JWT is attached by the shared Axios client.
- **Payment:** checkout sends only `booking_id` and a user-selected simulation
  outcome. The Payment Service reads amount/ownership from PostgreSQL and
  confirms a booking only after a successful backend response.
- **My Bookings:** `/my-bookings` combines owned bookings with the latest
  payment status and permits cancellation of pending reservations.

## Visual system

The interface uses a light blue-and-white palette with Inter typography,
navy headings, slate body text, subtle borders, and blue primary actions.
Event cards and details prefer catalog poster URLs; category artwork is used
only when an event has no poster. Homepage featured and additional events are
fetched from Catalog, not embedded as event fixtures. Category names are
navigation filters, not event counts.

The shared responsive header links Home, Explore events, and My bookings.
Login/signup links appear while signed out; an account link and logout action
appear after sign-in. Protected routes and service integrations remain
unchanged.

## Folder structure

```text
src/
  components/       # Navbar, footer, event cards, auth layout and route guard
  context/          # AuthContext and session restoration
  data/             # Event category labels and display formatters
  pages/            # Home, events, auth, profile, bookings and checkout
  services/         # Axios client, Auth, Catalog, Booking and Payment APIs
  App.jsx
  index.css         # Tailwind import, color tokens and responsive styles
  main.jsx
public/
  favicon.svg
Dockerfile          # Vite build stage + Nginx runtime
nginx.conf          # API reverse proxy + SPA fallback
```

## Local development

Prerequisites: Node.js 20.19+ or 22.12+, npm, and the backend running on
ports 3000/3001 (Catalog is reached through the Gateway).

```sh
cp -n .env.example .env
npm ci
npm run dev
```

Vite listens on `http://localhost:5173`. The `.env.example` sets
`VITE_API_BASE_URL=http://localhost:3000`. To build and serve the production
assets locally:

```sh
npm run build
npm run preview
```

## Docker

From the repository root, start the frontend together with the Gateway, Auth,
Catalog, Booking, Payment, and PostgreSQL:

```sh
cp -n .env.example .env
docker compose config --quiet
docker compose up --build -d --wait
docker compose ps
```

Before starting Compose, create and populate the root `.env` as described in
the repository README. The Compose file requires non-empty database/JWT
credentials and explicit CORS origins.

Open `http://localhost:8080`. `FRONTEND_PORT` in the root environment file can
change the host port. The frontend image defaults to the same-origin API base
(`/`), and Nginx forwards `/api/` to the Gateway. This avoids embedding
container-only hostnames in the browser bundle.

## API integration

`src/services/api.js` creates one Axios client using `VITE_API_BASE_URL` and
adds `Authorization: Bearer <token>` from browser storage for authenticated
requests. `src/services/authService.js` calls:

| Action | Request | API result used |
|---|---|---|
| Sign up | `POST /api/auth/signup` with `{ name, email, password }` | `{ success, user, token, expiresIn }`; confirms success, then redirects to login |
| Log in | `POST /api/auth/login` with `{ email, password }` | Stores the real returned `token`; then fetches `/me` |
| Restore/profile | `GET /api/auth/me` | Uses `{ success, user }` for the real dashboard profile |
| Browse events | `GET /api/events` | Loads paginated Catalog rows from PostgreSQL |
| Event detail | `GET /api/events/:id` | Loads the current Catalog event and ticket inventory |
| Create booking | `POST /api/bookings` with `{ event_id, quantity }` | Reserves inventory and returns a pending booking |
| My bookings | `GET /api/bookings/my` | Loads the authenticated user's bookings |
| Cancel booking | `POST /api/bookings/:id/cancel` | Cancels only a pending owned booking |
| Simulate payment | `POST /api/payments` with `{ booking_id, outcome }` | Records a demo outcome; success confirms the booking transactionally |
| Payment status | `GET /api/payments/my` or `/api/payments/:bookingId` | Returns the latest payment status for owned bookings |

API status errors (400, 401, 409, 429, 500, and 503) and network failures are
translated into user-facing messages. No database or JWT-signing secrets are
bundled into the frontend.

The Gateway and Auth Service use an explicit comma-separated `CORS_ORIGIN`
allowlist. For local development it must include
`http://localhost:5173`; the Compose frontend origin is
`http://localhost:8080`. Wildcard origins are not supported, and credentialed
CORS is disabled. Browser preflight requests are handled by the Gateway's CORS
middleware before API proxying.

## Authentication and storage limitation

The demo stores the access JWT in `localStorage` so a refresh can restore the
session. Startup calls `/api/auth/me`; an invalid or expired token is removed,
while a temporary network/server failure leaves the token available for retry.
Logout clears the token locally. This is **not production-secure** because
JavaScript on the page can access localStorage. Production should use a
backend-supported `HttpOnly`, `Secure`, `SameSite` cookie and a suitable CSRF
strategy. This frontend does not invent cookies or refresh-token support.

## Demo flow and limitations

1. Start the Docker Compose stack or run the backend separately.
2. Visit `/signup`, register with a valid email and an 8+ character password.
3. Sign in at `/login`; the frontend receives a real JWT from the Gateway.
4. Open `/dashboard` to see the profile returned by `/api/auth/me`.
5. Refresh the dashboard to exercise session restoration; log out and revisit it
   to check the protected-route redirect.
6. Try an existing email or an incorrect password to see backend errors.

Event cards, details, availability, and search/filter results come from Catalog
through the Gateway. Seed the Catalog with `docker compose exec catalog-service
npm run seed` to populate its ten example events and demo poster URLs. Images
have a category-art fallback if an external or Azure poster cannot load. The
footer's Image credits page lists the illustrative image sources and licenses.
To upload the seed images to an existing Azure Blob Storage account, follow the
Event poster images instructions in the repository README.

1. Browse `/events`, open a real event, choose a ticket quantity, and reserve.
2. The Booking Service decrements inventory and creates a `PENDING` booking.
3. Checkout clearly labels both outcomes as **DEMO / SIMULATED PAYMENT**.
   Simulated success confirms the booking only after the backend response;
   simulated failure leaves it pending for retry or cancellation.
4. Visit `/my-bookings` to review event, booking, and latest payment statuses,
   or cancel an eligible pending booking.

The Payment Service does not connect to a real provider and does not charge
money. The frontend stores the JWT in `localStorage` for this demo; this is not
production-secure. Pending bookings do not expire automatically.
