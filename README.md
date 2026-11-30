# GreenCharge

**[Open the live application](https://green-charge-phi.vercel.app)** · [Backend](https://greencharge-backend.onrender.com) · [Health check](https://greencharge-backend.onrender.com/api/health)

GreenCharge helps EV drivers plan charging around Great Britain's electricity generation mix and reserve an available charger.

- **Dashboard** shows the daily mix, clean-source share, forecast coverage, and greenest complete day across today and the next two days.
- **Smart Charging** recommends a continuous window of one to six hours and can prefill a reservation.
- **Reservations** shows charger power, location, and availability in a London-time calendar. Users confirm a charger, start time, and duration.
- **My Bookings** filters session history by status and lets users cancel upcoming or ongoing bookings. Cancelled entries remain visible.

Render's free service can spin down after inactivity. The first API request may take longer while it starts. [Render free service limits](https://render.com/docs/free#spinning-down-on-idle)

## Architecture and stack

```mermaid
flowchart LR
    Browser["User browser"] -->|"HTTPS: load static app"| Vercel["Vercel · React frontend"]
    Browser -->|"HTTPS: REST API and Bearer token on protected routes"| Render["Render · Express backend"]
    Render -->|"PostgreSQL over TLS"| Neon["Neon · PostgreSQL"]
    Render -->|"HTTPS: generation mix by date range"| NESO["NESO · Carbon Intensity API"]
```

The monorepo contains two independently installed and deployed npm projects. `frontend/` uses React, TypeScript, Vite, Recharts, FullCalendar, Luxon, and Lucide React. Pages compose components, services handle HTTP and authentication headers, and hooks manage request lifecycles. Dashboard and Reservations load lazily to defer chart and calendar code.

`backend/` uses Node.js, Express, TypeScript, Zod, and PostgreSQL on Neon. Routes attach middleware and dispatch to controllers. Validators define input schemas, controllers translate between HTTP and service calls, services apply business rules, and repositories execute SQL. Shared helpers and types support those layers. This separation lets energy calculations run in tests without an HTTP server or database.

## REST API

| Method | Path | Description | Bearer required | Main status codes |
| --- | --- | --- | --- | --- |
| GET | `/api/health/live` | Check that the API process responds | No | 200 |
| GET | `/api/health/ready` and `/api/health` | Check API and database connectivity | No | 200, 503 |
| GET | `/api/v1/energy/mix` | Get three London days of generation mix and coverage | No | 200, 502, 503, 504 |
| GET | `/api/v1/energy/best-window?hours=3` | Get the highest-scoring continuous window for the duration | No | 200, 400, 502, 503, 504 |
| GET | `/api/v1/chargers` | List chargers, locations, and power ratings | No | 200, 500 |
| GET | `/api/v1/chargers/:chargerId/reservations` | Get active, unexpired time blocks with an `isOwnReservation` flag | Yes | 200, 400, 401, 404 |
| GET | `/api/v1/reservations` | List the current session's reservation history | Yes | 200, 401, 500 |
| GET | `/api/v1/reservations/:reservationId` | Read one reservation owned by the current session | Yes | 200, 400, 401, 404 |
| POST | `/api/v1/reservations` | Reserve a charger for a future time | Yes | 201, 400, 401, 404, 409, 413, 415 |
| DELETE | `/api/v1/reservations/:reservationId` | Cancel an owned reservation | Yes | 204, 400, 401, 404, 409 |

`/api/v1` gives clients a stable business contract. The unversioned health check lets infrastructure monitor the service independently. Plural names identify collections, nesting scopes availability to one charger, and kebab-case keeps multiword paths readable. JSON uses camelCase and SQL uses snake_case.

`GET` reads, `POST` creates, and `DELETE` cancels. Creation returns `201` with a `Location` for the new resource. Cancellation returns an empty `204`, including when the owner repeats a successful cancellation. An overlap returns `409` because the request conflicts with current availability. Missing and other users' reservations both return `404` to protect resource existence.

Booking starts must align with the hour or half hour. Cancelling a completed booking returns `409 RESERVATION_ALREADY_ENDED`.

Business successes use a `data` envelope, with `meta.count` on lists. For example, a charger list with one result has this shape.

```json
{
  "data": [
    { "id": 1, "name": "GreenCharge 01", "location": "London - Central", "powerKw": 22 }
  ],
  "meta": { "count": 1 }
}
```

The health check returns `{"status":"ok","service":"GreenCharge API","database":"connected"}` when the database is reachable and `503` when it is unavailable. A create request uses `Content-Type: application/json` and an ISO 8601 start time with an offset. An illustrative body is `{"chargerId":1,"startTime":"2030-07-01T13:30:00Z","durationHours":2}`. The response includes the charger and reservation IDs, charger name and location, UTC start and end times, duration, status, and creation and cancellation timestamps. The relative `Location` points to `/api/v1/reservations/:reservationId`, where the owner can retrieve the new booking.

Central error middleware uses an `error` object with a stable code, message, and optional validation details. The rate limiter uses the same shape. `400` covers invalid input, `401` invalid or missing credentials, `413` oversized bodies, `415` unsupported formats, and `429` rate limits. `500` represents unexpected failures. Energy failures distinguish upstream errors (`502`), unavailable data (`503`), and upstream timeouts (`504`).

```json
{
  "error": {
    "code": "RESERVATION_CONFLICT",
    "message": "The selected charging station is already booked for this time period."
  }
}
```

## Energy data and Sliding Window

| Module | Responsibility |
| --- | --- |
| [`carbon-intensity.service.ts`](backend/src/services/carbon-intensity.service.ts) | Fetch and validate the three-day [NESO generation mix](https://api.carbonintensity.org.uk/), with a ten-second timeout and a five-minute process-local cache. |
| [`energy.utils.ts`](backend/src/utils/energy.utils.ts) | Filter, deduplicate, and sort half-hour intervals and sum the clean share of each interval. |
| [`energy-mix.service.ts`](backend/src/services/energy-mix.service.ts) | Compute daily averages and coverage and rank complete days using unrounded averages. |
| [`charging-window.service.ts`](backend/src/services/charging-window.service.ts) | Select a continuous charging window and report coverage for the search range. |

Clean energy includes biomass, nuclear, hydro, wind, and solar under the project's classification. The percentage describes the mix. Actual CO₂ emissions require a separate measurement. Each daily fuel share is the average of that fuel's percentages across available intervals. The daily clean share averages the clean shares of those same intervals. A day without data has a null clean share, and partial days show their coverage but cannot win the greenest-day comparison. Coverage compares available intervals against the elapsed time between consecutive London midnights, which yields 46, 48, or 50 half-hour intervals depending on daylight saving time.

The search covers tomorrow and the day after tomorrow in `Europe/London`. A session of `hours` needs `k = hours × 2` consecutive intervals. Add each clean share to a running sum and subtract the oldest share when the window exceeds `k`. Reset at gaps. Compare full windows before rounding and keep the earlier window on a tie. UTC timestamps preserve elapsed time through midnight and clock changes. Coverage flags incomplete forecasts, and the API returns `503` if no continuous window fits.

Continuity means the end of one interval equals the start of the next. Missing intervals are left out rather than filled with zeroes, so a candidate never bridges a forecast gap. Since every candidate has the same length, comparing sums picks the same winner as comparing averages. The API divides the winning sum by `k` and rounds it for display.

For two hours and consecutive shares of **50%, 60%, 70%, 80%, 90%** starting at 22:30, the first window averages `260 / 4 = 65%`. Subtract 50 and add 90 to get `300 / 4 = 75%`. The winning window runs from 23:00 to 01:00.

For `n` input intervals, `m` retained intervals, and `s` fuel entries in those retained intervals, normalization takes O(n + m log m) time and O(m) space. Computing and storing shares takes O(s) time and O(m) space. Sliding over the prepared scores takes O(m) time and O(1) additional space, versus O(mk) time if each window is summed from scratch. The calculation takes O(n + m log m + s) time and O(m) extra space overall. A cache miss also involves parsing, validation, and normalization of the wider three-day provider response. A cache hit reuses that normalized data.

## Reservations and database integrity

```mermaid
erDiagram
    CHARGERS ||--o{ RESERVATIONS : receives
    CHARGERS {
        integer id PK
        varchar name UK
        varchar location
        integer power_kw
        timestamptz created_at
    }
    RESERVATIONS {
        uuid id PK
        integer charger_id FK
        uuid user_id
        timestamptz start_time
        timestamptz end_time
        varchar status
        timestamptz created_at
        timestamptz cancelled_at
    }
```

The [schema](backend/database/schema.sql) gives each reservation one charger through a foreign key and prevents deleting chargers with linked reservations. It enforces unique charger names, positive power, whole-hour reservation durations of one to six hours, and consistency between cancellation status and timestamp. Indexes on `user_id` and `(charger_id, start_time)` support history and availability queries. PostgreSQL stores timestamps as `timestamptz`. Only `active` and `cancelled` are stored. The UI displays London time and derives upcoming, in-progress, and completed states from the time boundaries of active records.

A partial `EXCLUDE USING GiST` constraint checks active bookings for charger equality and time-range overlap. `btree_gist` supports the charger equality check in the same index. Half-open ranges `[start, end)` allow adjacent bookings. Two clients can read the same free slot before either writes, so only the database can settle the conflict at insert time. The API maps that violation to `409`. Overlaps across different chargers are allowed. Cancellation releases the slot and preserves the record.

## Security and limits

The browser stores a generated UUID v4 in `localStorage` and sends it as a Bearer token. The API derives the owner ID with HMAC-SHA256 and a server-side secret. Owner-scoped queries protect reads and cancellations, parameterized SQL binds inputs, and strict Zod schemas reject fields such as owner and status. Responses omit the token and internal owner ID.

Helmet sets security headers, CORS restricts browser access to the configured origin, and the API limits JSON bodies to 16 KB and business requests to 200 per 15 minutes per client key. Private responses use `Cache-Control: no-store`. Errors omit stack traces and raw database details. Public connections use HTTPS. Use TLS with certificate verification for Neon and keep credentials in ignored environment files.

Clearing browser storage, changing browser origin, or rotating the server secret can break access to the anonymous history. A copied token can be reused, including if an injected same-origin script reads it. There is no account recovery or token revocation. Forecasts can be partial, and a recommended slot can be taken before confirmation. Cache and rate-limit state are per process and reset on restart. Reservations persist in PostgreSQL.

## Local development

Use Node.js **26.x**, npm, and PostgreSQL 14 or later with permission to enable `btree_gist`. The commands below use a POSIX shell. In PowerShell use `Copy-Item` in place of `cp`.

```bash
git clone https://github.com/martus125/GreenCharge.git
cd GreenCharge
npm --prefix backend ci
npm --prefix frontend ci

createdb -h localhost -U postgres -W greencharge
psql -h localhost -U postgres -W -d greencharge -v ON_ERROR_STOP=1 -f backend/database/schema.sql
psql -h localhost -U postgres -W -d greencharge -v ON_ERROR_STOP=1 -f backend/database/seed.sql

cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Replace `postgres` in the commands with your database role if needed. Set the backend's `DATABASE_URL` for the database you initialized and use the generated value as `SESSION_SECRET`. Keep these values in `backend/.env`.

| File | Variables and local values |
| --- | --- |
| `backend/.env` | `PORT=3000`, `NODE_ENV=development`, `FRONTEND_URL=http://localhost:5173`, `TRUST_PROXY_HOPS=0` |
| `backend/.env` | `DATABASE_URL`, for example `postgresql://postgres:PASSWORD@localhost:5432/greencharge`, and a generated 64-character hex `SESSION_SECRET` |
| `backend/.env` | `CARBON_INTENSITY_API_URL=https://api.carbonintensity.org.uk` and optional `TEST_DATABASE_URL` for a separate database endpoint |
| `frontend/.env` | `VITE_API_URL=http://localhost:3000/api` |

Start each app in its own terminal, then open [the frontend](http://localhost:5173) and [the health check](http://localhost:3000/api/health). If Vite uses another port, match `FRONTEND_URL` to it and restart the backend.

```bash
npm --prefix backend run dev
npm --prefix frontend run dev
```

## Tests

Vitest runs both suites. Backend unit tests cover API input, reservation time boundaries, provider failures, and gaps and clock changes in energy data. Supertest covers the REST contract with mocked database and provider dependencies. React Testing Library, user-event, and jsdom cover navigation, stale availability, reservation conflicts, and cancellation with controlled time and API responses. Separate PostgreSQL tests exercise concurrent writes, exclusion, and cancellation. The standard backend coverage excludes those tests so it can run without database credentials.

```bash
npm --prefix backend run test
npm --prefix frontend run test
npm --prefix backend run test:coverage
npm --prefix frontend run test:coverage
```

Reports are written to each project's `coverage/` directory. For `npm --prefix backend run test:database`, apply the schema and seed to `greencharge_test` on a separate endpoint and configure `TEST_DATABASE_URL` alongside `DATABASE_URL`. The fixture rejects matching hosts, including pooled variants.

The PostgreSQL suite creates and cleans up its own records. Keep it pointed at the dedicated test database. For interactive work, both projects provide `npm run test:watch` from their respective directories.

| Suite | Passing tests | Line coverage | Branch coverage |
| --- | ---: | ---: | ---: |
| Backend standard | 287 | 92.98% | 88.38% |
| PostgreSQL integration | 13 | — | — |
| Frontend | 23 | 88.21% | 72.45% |
| **Total** | **323** | — | — |

## Deployment

| Service | Configuration |
| --- | --- |
| Vercel | Root `frontend`, Vite preset, build `npm run build`, output `dist`. Set `VITE_API_URL=https://greencharge-backend.onrender.com/api` at build time. |
| Render | Root `backend`, build `npm ci --include=dev && npm run build`, start `npm start`, check `/api/health/live`. Use the platform port, `NODE_ENV=production`, `FRONTEND_URL=https://green-charge-phi.vercel.app`, `DATABASE_URL`, and a persistent `SESSION_SECRET`. |
| Neon | Apply the schema and seed to the application database, use `sslmode=verify-full`, and keep the separate test endpoint out of production configuration. |

For an existing database, check for off-grid starts before applying [the half-hour migration](backend/database/migrations/001-reservation-start-half-hour.sql). The migration fails if existing rows violate the constraint. Review those rows before applying it.

Set the Render health path to `/api/health/live` after deploying a version that serves it. Monitor `/api/health/ready` for database connectivity. Readiness shares concurrent probes and caches results briefly, keeping probes separate from the reservation connection pool.

Verify the ingress path on staging before setting a nonzero `TRUST_PROXY_HOPS`. Compare resolved client addresses from separate networks through each supported ingress, and check that client-supplied forwarding headers cannot change the selected address. Production proxy settings remain unverified. [Express proxy settings](https://expressjs.com/en/guide/behind-proxies/) · [Render client IP guidance](https://render.com/articles/how-render-handles-ddos-attacks)

Release checks passed build, lint, tests, and backend typecheck. Read-only checks reached the deployed frontend and public API, including the CORS preflight. Browser booking checks used simulated API responses. A full booking run on the deployed services remains unverified.
