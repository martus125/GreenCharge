# GreenCharge

GreenCharge is a web application designed to help electric
vehicle users plan environmentally friendly charging sessions
based on Great Britain's energy generation mix.

## Project Goals

- Analyse the energy generation mix for three days.
- Find the optimal charging window based on clean energy availability.
- Book charging stations and manage reservations.
- Display charging station availability in a calendar.

## Technology Stack

### Frontend
- React
- TypeScript
- Vite

### Backend
- Node.js
- Express
- TypeScript

### Database
- PostgreSQL (Neon)

### Code Quality
- ESLint
- Prettier

## Project Structure

- `frontend/` - independent frontend application
- `backend/` - independent REST API application

## Local Development

### Backend

```bash
cd backend
npm install
npm run dev
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Copy the `.env.example` files to `.env` and configure
the required environment variables before starting.

## Technical Decisions

- Monorepo with clearly separated frontend and backend applications.
- TypeScript across both applications to improve type safety.
- REST API to separate business logic from the user interface.
- ESLint and Prettier to maintain consistent code quality.
- Centralised environment configuration to support local development
  and production deployment.

## API Design

The backend follows REST API conventions:

- Business endpoints are versioned using the `/api/v1` prefix.
- Resource collections use plural nouns.
- URL paths use lowercase letters and kebab-case.
- HTTP methods represent operations on resources.
- JSON properties use camelCase.
- Database columns use snake_case.
- HTTP status codes reflect the actual request outcome.

The infrastructure endpoint `/api/health` remains unversioned.

## Error Handling

The application uses centralised error-handling middleware
and a custom AppError class.

Error responses contain a stable error code and a
human-readable message.

Internal exceptions, database errors, stack traces and
sensitive configuration details are never exposed to clients.

## Security

- Helmet for HTTP security headers.
- CORS restricted to the configured frontend origin.
- Rate limiting to reduce excessive API requests.
- Request body size limited to 16 KB.
- Zod for runtime data validation.
- Environment variables for sensitive configuration.
- Disabled X-Powered-By header.

## External Energy API Integration

Energy generation data is retrieved from the public
Carbon Intensity API.

The integration includes:

- Dynamic date range calculation.
- Runtime response validation using Zod.
- Filtering intervals outside the requested date range.
- Duplicate interval removal.
- Chronological sorting.
- Five-minute in-memory cache.
- Ten-second request timeout.

### Time Zone Handling

Calendar days are calculated using the Europe/London
time zone, while communication with the external API
uses UTC.

This approach supports daylight saving time changes
without assuming that every day contains exactly
48 half-hour intervals.

### Forecast Limitations

The external API does not always provide complete
forecast data for all three requested days.

The application preserves available intervals without
generating artificial values or replacing missing data
with zeros.

Only available, valid intervals are used for subsequent
calculations.

### Clean Energy Sources

According to the project requirements, the following
energy sources are classified as clean:

- Biomass
- Nuclear
- Hydro
- Wind
- Solar

## External API

[Carbon Intensity API](https://carbon-intensity.github.io/api-definitions/)

## Database Design

PostgreSQL is hosted on Neon.

The database contains two main tables:

- chargers
- reservations

Database integrity is maintained using primary keys,
foreign keys, check constraints and indexes.

A PostgreSQL exclusion constraint prevents overlapping
active reservations for the same charging station,
including concurrent booking attempts.

Reservation durations are restricted to full hours,
between one and six hours.

Database initialisation scripts are located in:

- backend/database/schema.sql
- backend/database/seed.sql

## Project Status

Currently under development.