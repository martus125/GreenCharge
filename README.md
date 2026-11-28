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

## External API

[Carbon Intensity API](https://carbon-intensity.github.io/api-definitions/)

## Project Status

Currently under development.