# GreenCharge

**[Open GreenCharge](https://green-charge-phi.vercel.app)** · [API health](https://greencharge-backend.onrender.com/api/health)

GreenCharge helps EV drivers in Great Britain find a cleaner time to charge and book a charger.

- **Dashboard** shows the average share of each energy source for today, tomorrow, and the day after tomorrow. It highlights the cleanest day with complete data and flags gaps in the forecast.
- **Smart Charging** finds the cleanest continuous 1–6 hour window across tomorrow and the day after. Expand **Hourly energy forecast** below the result to see the half-hour forecast and the highlighted recommendation. Gaps show where data is missing.
- **Reservations** shows booked slots in a calendar. Pick any charger and available future start on the hour or half hour for 1–6 whole hours. You can use the recommended time or choose your own. The form explains conflicts.
- **My Bookings** lists your reservations and lets you cancel an upcoming or ongoing booking. **Add to calendar** downloads an `.ics` file for an upcoming booking. Imported events stay in your calendar until you remove them.

The layout adapts to phones, tablets, and desktops. Use the controls next to the logo to switch between English and Polish or between light and dark themes. The browser remembers both choices. Tab URLs support direct links and browser navigation.

## Architecture

```mermaid
flowchart LR
    Browser["User browser"] -->|"HTTPS: load static app"| Vercel["Vercel · React frontend"]
    Browser -->|"HTTPS: REST API and Bearer token on protected routes"| Render["Render · Express backend"]
    Render -->|"PostgreSQL over TLS"| Neon["Neon · PostgreSQL"]
    Render -->|"HTTPS: generation mix by date range"| NESO["NESO · Carbon Intensity API"]
```

The monorepo has two separate apps, each with its own npm scripts. The React and TypeScript frontend uses Vite, Recharts, FullCalendar, Luxon, and Lucide React. API calls live in frontend services. The Node.js and Express backend uses TypeScript and PostgreSQL on Neon. Controllers handle HTTP, services calculate results and apply booking rules, and repositories handle SQL.

## API

| Method | Path | Description | Bearer required | Main status codes |
| --- | --- | --- | --- | --- |
| GET | `/api/health/live` | Check that the API process responds | No | 200 |
| GET | `/api/health/ready` and `/api/health` | Check API and database connectivity | No | 200, 503 |
| GET | `/api/v1/energy/mix` | Get three London days of generation mix and coverage | No | 200, 502, 503, 504 |
| GET | `/api/v1/energy/best-window?hours=3` | Get the recommended window, coverage, and half-hour clean energy shares | No | 200, 400, 502, 503, 504 |
| GET | `/api/v1/chargers` | List chargers, locations, and power ratings | No | 200, 500 |
| GET | `/api/v1/chargers/:chargerId/reservations` | Get active, unexpired time blocks with an `isOwnReservation` flag | Yes | 200, 400, 401, 404 |
| GET | `/api/v1/reservations` | List the current session's reservation history | Yes | 200, 401, 500 |
| GET | `/api/v1/reservations/:reservationId` | Read one reservation owned by the current session | Yes | 200, 400, 401, 404 |
| POST | `/api/v1/reservations` | Reserve a charger for a future time | Yes | 201, 400, 401, 404, 409, 413, 415 |
| DELETE | `/api/v1/reservations/:reservationId` | Cancel an owned reservation | Yes | 204, 400, 401, 404, 409 |

Business endpoints use `/api/v1` so the contract can evolve independently of health checks. Paths use plural resource names and kebab-case, with camelCase in JSON and snake_case in SQL. Business responses use `data`, lists add `meta.count`, and errors use `error.code` and `error.message`.

Creating a booking returns `201` with a `Location` header. Cancelling returns an empty `204`, even if the owner repeats it. Overlap and completed-booking cancellation return distinct `409` error codes. Missing and other users' bookings both return `404` to protect their existence. The rate limiter returns `429`.

## Energy calculation

The [NESO Carbon Intensity API](https://api.carbonintensity.org.uk/) provides half-hour generation data. [The provider service](backend/src/services/carbon-intensity.service.ts) fetches, validates, and caches it for five minutes. [Energy utilities](backend/src/utils/energy.utils.ts) normalize intervals and calculate clean shares. Separate services [average days](backend/src/services/energy-mix.service.ts) and [find the best window](backend/src/services/charging-window.service.ts).

Clean sources are biomass, nuclear, hydro, wind, and solar under the task's definition. Daily averages use available intervals. London day boundaries account for clock changes, and UTC timestamps preserve elapsed time through midnight and DST.

A session of `h` hours needs `k = 2h` consecutive intervals. Sliding Window adds the new share, drops the oldest, and resets at forecast gaps. Ties favor the earlier window before rounding. If no window fits, the API returns `503`.

The recommendation response includes the forecast points used by the chart, so opening it requires no extra API request.

For two hours with shares **50%, 60%, 70%, 80%, 90%** from 22:30, the first window averages 65%. Dropping 50 and adding 90 gives 75%, so **23:00–01:00** wins. For `n` input intervals and `m` retained ones, normalization costs O(n + m log m). Computing shares is linear in the retained fuel entries. The scan takes O(m) instead of O(mk), with O(1) extra working space over the prepared scores.

## Database and sessions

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

The [seed](backend/database/seed.sql) adds three named chargers with locations. PostgreSQL keeps booking history, and cancellation releases the slot. The [schema](backend/database/schema.sql) uses `EXCLUDE USING GiST` with `btree_gist` to stop overlapping active bookings for the same charger, even when two requests arrive together. Half-open ranges `[start, end)` let bookings touch. Different chargers can be booked at the same time.

There are no accounts. The browser stores a UUID in `localStorage` and sends it as a Bearer token. The server derives the owner ID with HMAC-SHA256 and scopes history and cancellation to that owner. Clearing site data or switching browsers loses access to the old history. A copied token grants access to its session.

Zod validates inputs, SQL uses parameters, and the API uses Helmet, CORS, rate limiting, a 16 KB JSON limit, and `Cache-Control: no-store` on private responses. Public connections use HTTPS, and Neon uses TLS.

## Run locally

### Docker Compose

Use Docker with Compose v2. From the repository root, copy the Compose environment
template and generate a session secret:

```bash
cp .env.example .env
docker run --rm node:26-bookworm-slim node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

In PowerShell, use `Copy-Item .env.example .env` for the copy command. Paste the
generated value into `SESSION_SECRET` in the root `.env` and keep it across
restarts so your browser can still access its bookings.

```bash
docker compose up --build
```

Open [localhost:8080](http://localhost:8080). Check the API and database at
[localhost:8080/api/health/ready](http://localhost:8080/api/health/ready).
PostgreSQL loads the schema and seeds three chargers when it initializes an
empty volume. Energy forecasts require access to the NESO API.

Use `docker compose down` to stop the stack and keep the data. To delete all
local bookings and seed a fresh database on the next start, use
`docker compose down --volumes`. After changing application code, run
`docker compose up --build` again.

### Node.js and PostgreSQL

Use Node.js 26.x and PostgreSQL 14+ with permission to enable `btree_gist`. From the repository root:

```bash
npm --prefix backend ci
npm --prefix frontend ci
createdb -h localhost -U postgres -W greencharge
psql -h localhost -U postgres -W -d greencharge -v ON_ERROR_STOP=1 -f backend/database/schema.sql
psql -h localhost -U postgres -W -d greencharge -v ON_ERROR_STOP=1 -f backend/database/seed.sql
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

In PowerShell, use `Copy-Item` for the copy commands. Set `DATABASE_URL` and paste the generated `SESSION_SECRET` into `backend/.env`. Start each app in its own terminal.

```bash
npm --prefix backend run dev
npm --prefix frontend run dev
```

Open [localhost:5173](http://localhost:5173). If the port changes, update `FRONTEND_URL` in the backend to match.

## Tests

Booking tests come first because overlapping reservations leave two drivers expecting the same charger, and ownership bugs can expose someone else's bookings. Energy tests cover gaps and clock changes. Frontend tests use mocked API responses to cover conflict recovery, saved language and theme preferences, calendar export, and the forecast chart. Separate PostgreSQL tests exercise concurrent writes.

| Suite | Passed | Lines | Branches |
| --- | ---: | ---: | ---: |
| Backend | 287 | 93.00% | 88.38% |
| PostgreSQL (last isolated run) | 13 | — | — |
| Frontend | 29 | 88.88% | 75.39% |
| **Total** | **329** | — | — |

Run `npm --prefix backend run test:coverage` and `npm --prefix frontend run test:coverage`. Run `npm --prefix backend run test:database` separately with `TEST_DATABASE_URL` pointing to a seeded `greencharge_test` on an isolated endpoint. Those tests are outside standard coverage.

## Deployment

- **Vercel** uses root `frontend`, build `npm run build`, output `dist`, and `VITE_API_URL=https://greencharge-backend.onrender.com/api`.
- **Render** uses root `backend`, build `npm ci --include=dev && npm run build`, and start `npm start`. Set `FRONTEND_URL` to the Vercel origin, `DATABASE_URL` to the Neon application database, and a stable `SESSION_SECRET`. Free instances can take longer to answer after idle periods.
- **Neon** uses `sslmode=verify-full`. For existing databases, review off-grid starts before applying [the half-hour migration](backend/database/migrations/001-reservation-start-half-hour.sql).

Switch Render's health path to `/api/health/live` once it returns `200` on the deployed version. Use `/api/health/ready` to check the database. Production proxy settings and the full deployed booking flow remain unverified.
