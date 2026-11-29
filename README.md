# GreenCharge

## Project overview

GreenCharge helps EV drivers choose when to charge using the Great Britain electricity generation mix. It compares the share of selected energy sources across days, finds a continuous charging window for a given duration, and lets users reserve an available charger. The energy recommendation and charger availability are checked separately, so a recommended time can already be booked at a particular charger.

## Live application

| Service | URL |
| --- | --- |
| Frontend | [GreenCharge on Vercel](https://green-charge-phi.vercel.app) |
| Backend | [Render API base URL](https://greencharge-backend.onrender.com) |
| Health check | [API and database health](https://greencharge-backend.onrender.com/api/health) |
| External API | [NESO Carbon Intensity API](https://api.carbonintensity.org.uk) |

The backend base URL identifies the service. Use the health check to verify availability. Render's free web services can spin down after inactivity, so the first API request may take noticeably longer while the backend starts. If the first request fails during startup, retry once the health check succeeds. [Render free service limits](https://render.com/docs/free#spinning-down-on-idle)

## Features

- **Dashboard** shows the daily average generation mix for today, tomorrow, and the day after tomorrow. It displays the clean-source share and interval coverage for each day and identifies the greenest day among those with complete data.
- **Smart Charging** finds the best available continuous window for one to six hours across tomorrow and the day after tomorrow. Users can carry the recommendation into the reservation form.
- **Reservations** shows charger power, location, and availability in a London-time calendar. Users choose a charger and start time, review the end time, and confirm a reservation.
- **My Bookings** lists the current session's reservations and supports filtering by upcoming, in progress, completed, and cancelled. The interface offers cancellation for upcoming and in-progress bookings and keeps cancelled entries in the history.

## Technology stack

| Area | Technologies and rationale |
| --- | --- |
| Frontend | React and TypeScript support component-based UI and typed state. Vite provides development tooling and a static production build. Recharts renders the energy mix, FullCalendar provides date and time views, Luxon handles London time, and Lucide React supplies icons. |
| Backend | Node.js, Express, and TypeScript provide the HTTP layer and typed application code. Zod validates requests and provider responses. Helmet, CORS, and express-rate-limit implement HTTP protections. |
| Data | PostgreSQL on Neon stores chargers and reservations. Its exclusion constraint enforces booking exclusivity even under concurrent writes. |
| Testing and hosting | Vitest runs both suites. Supertest exercises Express routes, and React Testing Library exercises frontend behavior in jsdom. Vercel hosts the frontend and Render runs the API. |

## System architecture

```mermaid
flowchart LR
    Browser["User browser"] -->|"HTTPS: load static app"| Vercel["Vercel · React frontend"]
    Browser -->|"HTTPS: REST API and Bearer token on protected routes"| Render["Render · Express backend"]
    Render -->|"PostgreSQL over TLS"| Neon["Neon · PostgreSQL"]
    Render -->|"HTTPS: generation mix by date range"| NESO["NESO · Carbon Intensity API"]
```

The repository holds two independently installed and deployed npm projects.

```text
GreenCharge/
  backend/
    database/    PostgreSQL schema and charger seed data
    src/         Express API, services and persistence
    tests/       Unit, HTTP integration and PostgreSQL tests
  frontend/
    src/         React application
    tests/       Component, navigation, API client and utility tests
```

| Backend layer | Responsibility |
| --- | --- |
| Routes | Map HTTP methods and paths and attach route-specific middleware. |
| Controllers | Validate request input with schemas, invoke services, and serialize HTTP responses. |
| Services | Fetch and process energy data, apply reservation rules, and translate database conflicts into application errors. |
| Repositories | Execute parameterized SQL and return database rows. |
| Validators | Define Zod schemas for client input and energy provider payloads. |
| Middleware | Resolve authentication, apply rate limits, and produce consistent error responses. |
| Utils | Provide shared date, interval, validation, identity, and error helpers. |
| Types | Define application, API, and database shapes. |

Frontend pages assemble the four views from reusable components. Services build requests and handle the common API envelope, authentication, and errors. Hooks manage request lifecycles, including cancellation of outdated reads, and utilities handle London time, booking status, and the local session token. Keeping HTTP and business rules out of rendering code lets UI tests control network responses and lets backend calculations be tested without Express or a database connection.

## REST API design

Bearer authentication is required where the response includes session-specific data or where the request changes a booking. Business routes can also return `429` if the rate limit is reached.

| Method | Path | Description | Bearer required | Main status codes |
| --- | --- | --- | --- | --- |
| GET | `/api/health` | Check API and database connectivity | No | 200, 503 |
| GET | `/api/v1/energy/mix` | Get three London days of generation mix and coverage | No | 200, 502, 503, 504 |
| GET | `/api/v1/energy/best-window?hours=3` | Get the highest-scoring continuous window for the requested duration | No | 200, 400, 502, 503, 504 |
| GET | `/api/v1/chargers` | List chargers, locations, and power ratings | No | 200, 500 |
| GET | `/api/v1/chargers/:chargerId/reservations` | Get active, unexpired time blocks and whether each belongs to the current session | Yes | 200, 400, 401, 404 |
| GET | `/api/v1/reservations` | List the current session's reservation history | Yes | 200, 401, 500 |
| GET | `/api/v1/reservations/:reservationId` | Get one reservation owned by the current session | Yes | 200, 400, 401, 404 |
| POST | `/api/v1/reservations` | Reserve a charger for a future time | Yes | 201, 400, 401, 404, 409, 413, 415 |
| DELETE | `/api/v1/reservations/:reservationId` | Cancel a reservation owned by the current session | Yes | 204, 400, 401, 404 |

- **Versioning.** `/api/v1` gives clients a stable business contract while leaving room for later versions. The infrastructure health check has a stable URL independent of that contract.
- **Naming and resources.** Plural nouns identify collections, and the nested charger route scopes its time blocks to one charger. Kebab-case makes multiword paths readable. JSON uses JavaScript-style camelCase and SQL uses snake_case.
- **Methods and outcomes.** `GET` reads resources or computed views. `POST` creates a reservation and returns `201 Created` with a `Location` pointing to the new resource. `DELETE` cancels it and returns `204 No Content`. Repeating a successful cancellation for the same owner leaves the same state and also returns `204`.
- **Conflict and privacy.** `409 Conflict` indicates an overlap with an active booking. Lookup and cancellation return `404` for both missing and other users' reservations to avoid disclosing whether a private resource exists.
- **Errors.** Central Express middleware serializes exceptions into an `error` object with a stable `code`, a readable `message`, and optional validation `details`. The rate limiter uses the same shape. Invalid input or malformed JSON returns `400`, missing or invalid credentials `401`, excessive JSON size `413`, unsupported request format `415`, and unexpected server errors `500`. Provider failures use `502`, unavailable data or failed database health checks use `503`, and provider timeouts use `504`.

Business successes use a `data` envelope. List endpoints also provide `meta.count`. For example, a charger list containing one record has this shape.

```json
{
  "data": [
    { "id": 1, "name": "GreenCharge 01", "location": "London - Central", "powerKw": 22 }
  ],
  "meta": { "count": 1 }
}
```

A reservation request uses `Content-Type: application/json` and an `Authorization: Bearer` header. The request body contains only the charger ID, an ISO 8601 start time with an offset, and the duration in whole hours. This example uses an illustrative future date.

```json
{ "chargerId": 1, "startTime": "2030-07-01T13:30:00Z", "durationHours": 2 }
```

A successful request returns `201 Created` and a relative `Location` such as `/api/v1/reservations/98387e66-ee2c-4cd4-9e19-9fbb15c86658`. Its `data` object includes the reservation ID, charger name and location, UTC start and end times, duration, status, and creation and cancellation timestamps.

An overlap returns `409` with the following response.

```json
{
  "error": {
    "code": "RESERVATION_CONFLICT",
    "message": "The selected charging station is already booked for this time period."
  }
}
```

The health check has its own small response shape. A successful check returns `{"status":"ok","service":"GreenCharge API","database":"connected"}`.

## Energy data and algorithms

The backend fetches national generation-mix percentages from the Carbon Intensity API. It requests the range from the start of today to the end of the day after tomorrow in `Europe/London`, with range boundaries sent in UTC. It validates the payload, filters out-of-range and invalid intervals, deduplicates by start time, and sorts chronologically. An accepted interval spans 30 elapsed minutes and is aligned to a half-hour boundary. [Carbon Intensity API reference](https://api.carbonintensity.org.uk/)

For each local day, the service averages each fuel's shares over available intervals. The clean share for an interval is the sum of **biomass, nuclear, hydro, wind, and solar**. The daily clean share is the mean of those interval shares. This classification follows the project requirements and describes the electricity mix. Actual CO₂ emissions require a separate carbon-intensity measurement.

Coverage counts actual versus expected intervals. The expected count derives from elapsed time between London midnights, so it can be 46, 48, or 50. Missing intervals are left missing. A partial day displays the average over available intervals and its coverage. A day with no data has a null clean share. Only complete days qualify as the greenest day, and the comparison uses unrounded averages. Equal scores favor the earlier day.

## Optimal charging window — Sliding Window

1. Accept a whole number of hours from 1 to 6 and compute `k = hours × 2`.
2. Keep the normalized intervals for tomorrow and the day after tomorrow in London. Compute the clean share for each interval.
3. Scan forward and add each interval to a running sum. Once the window exceeds `k` intervals, subtract the oldest share. Reset the window at any gap where the preceding end and current start differ.
4. Score each complete window by its sum. All candidate windows have the same length, so maximizing the sum also maximizes the average. Compare unrounded sums and keep the earlier window on a tie, using a small tolerance for floating-point arithmetic.
5. Round the winning average for the API response and return both the window and the full search range's coverage. If no continuous window fits, return `503`.

For two hours, `k = 4`. Suppose five consecutive intervals starting at 22:30 have clean shares of 50%, 60%, 70%, 80%, and 90%. The first window averages `260 / 4 = 65%`. Subtracting 50 and adding 90 gives `300 / 4 = 75%`. The second window starts at 23:00, ends at 01:00 the next day, and wins. UTC timestamps govern continuity and elapsed duration, so a clock change can skip or repeat a displayed London hour without splitting continuous data.

Let `n` be the number of input intervals, `m` the number kept after normalization, `s` the total number of fuel entries in the kept intervals, and `k` the window length.

| Step | Time | Extra space |
| --- | --- | --- |
| Filter, deduplicate, sort | O(n + m log m) | O(m) for the map and sorted array |
| Compute interval clean shares | O(s) | O(m) for the shares |
| Slide the window | O(m) | O(1) for indices, sum, and best candidate |
| Naive scan over prepared scores | O(mk), by summing each candidate again | O(1) if reusing the prepared arrays |

The recommendation calculation therefore takes O(n + m log m + s) time and O(m) extra space. On a cache miss, the provider first parses and validates the response and normalizes the wider three-day range. For N provider intervals of which M are retained, that normalization adds O(N + M log M) time and O(M) extra space. A cache hit reuses the normalized provider data.

- [`carbon-intensity.service.ts`](backend/src/services/carbon-intensity.service.ts) fetches and validates upstream data, applies a ten-second timeout, and caches the normalized range for five minutes per process.
- [`energy.utils.ts`](backend/src/utils/energy.utils.ts) normalizes intervals and computes clean shares.
- [`energy-mix.service.ts`](backend/src/services/energy-mix.service.ts) calculates daily averages, coverage, and the greenest complete day.
- [`charging-window.service.ts`](backend/src/services/charging-window.service.ts) evaluates continuous windows and formats the recommendation and coverage.

## Database design and reservations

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

Each reservation references one charger. Charger names are unique, charger power must be positive, and the foreign key prevents deleting a charger with linked reservations. Reservation checks enforce a duration of one to six elapsed whole hours and consistency between `status` and `cancelled_at`. Status is stored as `active` or `cancelled`. The frontend derives upcoming, in progress, and completed from the time boundaries of active records. Timestamps use `timestamptz` to preserve instants, and display uses London time. An index on `user_id` supports history lookups and `(charger_id, start_time)` supports charger-specific queries.

The [schema](backend/database/schema.sql) uses a partial `EXCLUDE USING GiST` constraint on active reservations. The `btree_gist` extension enables charger ID equality in the same constraint that tests time-range overlap. The half-open interval `[start, end)` includes the start and excludes the end, so one session may begin exactly as another ends.

The frontend checks availability for immediate feedback. Two clients can still read the same availability before either writes. PostgreSQL enforces exclusivity during the write and the API maps the exclusion violation to `409`. Overlapping bookings for different chargers can succeed. Cancellation changes the status and records the cancellation timestamp, releasing the time block while keeping the record in the owner's history.

## Security

- **Anonymous session.** The browser generates a UUID v4, stores it in `localStorage`, and sends it as a Bearer token on protected requests. The backend validates the UUID and derives a UUID-shaped internal owner ID from HMAC-SHA256 using the server-only `SESSION_SECRET`. The API leaves the original token and internal owner ID out of booking responses.
- **Authorization and input.** Reservation reads and cancellation are scoped to the derived owner ID, mitigating insecure direct object references and broken object-level authorization. Strict Zod schemas reject extra reservation fields, preventing clients from assigning ownership or status. SQL uses bound parameters. Charger availability exposes times and an `isOwnReservation` flag for the current session.
- **HTTP protections.** Helmet sets security headers, the framework signature is disabled, and CORS allows the configured frontend origin. The business API rate limit is 200 requests per 15 minutes per client key, with an in-process store. The JSON parser limits bodies to 16 KB. Protected reservation responses use `Cache-Control: no-store`. Error responses sanitize unexpected exceptions and omit stack traces and raw database errors.
- **Transport and configuration.** The public endpoints use HTTPS. For Neon, use a PostgreSQL connection string with TLS and certificate verification, as shown by `sslmode=verify-full` in the example. Connection strings and the session secret belong in backend environment variables. Git ignores local `.env` files and tracks placeholder examples.
- **Session limits.** Access is tied to a browser origin. Clearing browser storage or changing the server secret breaks access to that session's existing history. Anyone who obtains the token can use the session. An application running script on the same origin can read `localStorage`, so XSS remains a relevant threat. The app does not provide accounts, recovery, or server-side token revocation.

## Local development

Use **Node.js 26.13.1**, the version declared in the backend package, npm supplied with Node, and access to PostgreSQL with permission to enable `btree_gist`. The commands below use a POSIX-style shell. In PowerShell use `Copy-Item` for the two copy commands.

```bash
git clone https://github.com/martus125/GreenCharge.git
cd GreenCharge
npm --prefix backend ci
npm --prefix frontend ci
```

Create a local PostgreSQL database and initialize it with the files in this repository. Replace `postgres` with your local database role as appropriate. These commands prompt for the database password.

```bash
createdb -h localhost -U postgres -W greencharge
psql -h localhost -U postgres -W -d greencharge -v ON_ERROR_STOP=1 -f backend/database/schema.sql
psql -h localhost -U postgres -W -d greencharge -v ON_ERROR_STOP=1 -f backend/database/seed.sql
```

Copy the environment examples and generate a unique secret. Put the generated value in `backend/.env` and set `DATABASE_URL` for the database you initialized.

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

| File | Variable | Purpose | Safe example or default |
| --- | --- | --- | --- |
| `backend/.env` | `PORT` | API listen port | `3000` |
| `backend/.env` | `NODE_ENV` | Runtime environment | `development` locally, `production` when deployed |
| `backend/.env` | `FRONTEND_URL` | Allowed browser origin for CORS | `http://localhost:5173` |
| `backend/.env` | `CARBON_INTENSITY_API_URL` | Generation-mix provider base URL | `https://api.carbonintensity.org.uk` |
| `backend/.env` | `DATABASE_URL` | Application PostgreSQL connection | `postgresql://postgres:PASSWORD@localhost:5432/greencharge` |
| `backend/.env` | `SESSION_SECRET` | HMAC key | Generate 64 hexadecimal characters with the command above |
| `backend/.env` | `TRUST_PROXY_HOPS` | Trusted proxy hop count | `0` for direct local connections |
| `backend/.env` | `TEST_DATABASE_URL` | Dedicated PostgreSQL test connection | Leave empty unless an isolated endpoint is configured |
| `frontend/.env` | `VITE_API_URL` | Public API base URL used by the browser | `http://localhost:3000/api` |

Start the two processes in separate terminals from the repository root.

```bash
npm --prefix backend run dev
npm --prefix frontend run dev
```

Open [the local frontend](http://localhost:5173) and verify [the local API health check](http://localhost:3000/api/health). If Vite selects a different port, update `FRONTEND_URL` to match the address in the browser and restart the backend.

## Testing

- **Backend unit tests** cover input validation, authentication, reservation periods, provider behavior, and energy calculations, including missing data and clock changes.
- **REST integration tests** use Supertest to exercise the Express application. They cover the HTTP contract, authentication, ownership, invalid requests, and security headers using mocked database and provider dependencies.
- **PostgreSQL integration tests** use a real isolated database to exercise repositories, adjacent and overlapping periods, concurrent writes, and cancellation.
- **Frontend tests** use Vitest, React Testing Library, user-event, and jsdom. They mock network responses and control time to test navigation, dashboard and recommendation states, reservation races, booking history, and cancellation. Browser smoke checks with simulated API responses provide additional UI verification.

```bash
npm --prefix backend run test
npm --prefix frontend run test
npm --prefix backend run test:coverage
npm --prefix frontend run test:coverage
```

Coverage reports are generated under each application's `coverage/` directory. The standard backend suite explicitly excludes `tests/database/` so CI and local unit and REST tests can run without PostgreSQL credentials or network access. PostgreSQL results are reported separately and are outside the standard coverage numbers.

To run database tests, create a database named `greencharge_test` on an endpoint separate from the application database, apply the same schema and seed files to it, and set `TEST_DATABASE_URL`. The fixture requires both URLs and rejects a matching host even if one connection uses a pooler. The suite writes and cleans up its own test records. Run it only against the dedicated database.

```bash
npm --prefix backend run test:database
```

| Suite | Passing tests | Line coverage | Branch coverage |
| --- | ---: | ---: | ---: |
| Backend standard | 279 | 93.11% | 90.41% |
| PostgreSQL integration | 12 | — | — |
| Frontend | 23 | 88.39% | 73.23% |
| **Total** | **314** | — | — |

## Deployment

| Service | Configuration |
| --- | --- |
| Vercel | Project root `frontend`, Vite preset, `npm run build`, output `dist`. Set `VITE_API_URL=https://greencharge-backend.onrender.com/api` at build time. |
| Render | Project root `backend`, Node runtime, build with `npm ci && npm run build`, start with `npm start`, and health check at `/api/health`. Use the platform port and set `NODE_ENV=production`, `FRONTEND_URL=https://green-charge-phi.vercel.app`, `DATABASE_URL`, and a persistent `SESSION_SECRET`. |
| Neon | Apply the schema and seed files to the application database and configure TLS in the connection string. Use a separate endpoint for test data and keep the test URL out of production configuration. |

The API rate limiter uses Express's resolved client IP. Verify the request path on Render before choosing a nonzero `TRUST_PROXY_HOPS`. In a staging service, compare socket and resolved client addresses from separate networks and through each supported ingress. Choose a numeric hop count only if the trusted proxy path is consistent and the ingress handles forwarded addresses correctly. The live proxy topology and hop setting were outside the public endpoint checks. [Express proxy configuration](https://expressjs.com/en/guide/behind-proxies/) · [Render edge and client IP](https://render.com/articles/how-render-handles-ddos-attacks)

Free-tier quotas and Render cold starts affect demo responsiveness. The energy cache and rate limit counters are per process and reset on restart. Reservations persist in Neon across API restarts.

## Design decisions and trade-offs

- **Monorepo, layered architecture, and REST.** Two independent npm projects keep setup and review together while preserving separate deployments. The HTTP boundary gives the browser a stable contract and lets calculation and persistence logic evolve independently. TypeScript catches shape mismatches during development, and Zod checks data at runtime.
- **Sliding Window and incomplete forecasts.** A running sum avoids repeated calculation. Partial data remains visible, with eligibility and coverage shown explicitly. Recommendations depend on the available upstream forecast, and charger availability can change before confirmation.
- **PostgreSQL exclusivity.** Database persistence survives process restarts and enforces the booking invariant for every writer. It adds infrastructure and makes the overlap constraint PostgreSQL-specific.
- **Anonymous access.** A local session removes sign-up friction for the demo and trades away cross-device access and account recovery.
- **Cache and lazy loading.** A five-minute in-memory cache reduces provider requests and can serve data up to five minutes old. Dashboard and Reservations load lazily to defer chart and calendar code until needed.
- **Test isolation.** Mocked tests run deterministically and cover error paths. The separate PostgreSQL suite verifies behavior that mocks cannot establish, especially exclusion under concurrency.

## Final verification

The release check passed frontend build, lint, Vitest and coverage, plus backend typecheck, build, lint, Vitest and coverage, and the separate PostgreSQL suite. Public read-only checks returned `200` for the frontend, health check, charger list, energy mix, and three-hour recommendation. The API base path returned the expected JSON `404`, and the external provider documentation returned `200`. The CORS preflight returned `204` with the configured Vercel origin and authorization header allowed. A full booking journey on the deployed services and verification of the live proxy configuration require separate checks.
