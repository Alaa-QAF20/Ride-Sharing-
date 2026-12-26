# GoRide - Ride-Sharing and Transportation Management System

Software Engineering course project, Palestine Polytechnic University.
Supervisor: Dr. Ezdehar Jawabreh.

## Team
- Alaa alnatsha
- Alaa qufaisha (team leader)
- Mohammed Ebido

## Overview
GoRide is a web-based ride-sharing system. Passengers request and pay for rides, drivers accept and complete them, and administrators approve drivers and monitor operations. Full requirements are in the SRS inside `docs/`.

## Architecture
Client-server, layered MVC, modular monolith with a REST API under `/api/v1`.
Design patterns: Strategy (pricing), Observer (notifications), Adapter (map and payment services).

## Folder structure
```
frontend/               Client pages and UI (Passenger, Driver, Admin)
backend/
  controllers/          HTTP request handling and validation
  services/             Business logic (pricing, matching, trip status)
  repositories/         Database access
  adapters/             External Map and Payment service adapters
  models/               Entity definitions
  routes/               REST route definitions
  middleware/           Authentication and role-based access control
database/               Schema, migrations and seed data
docs/                   SRS and design documents
```

## Project management
- Jira board: https://ppu-team-wedb1gb0.atlassian.net/jira/software/projects/SCRUM/boards/1/backlog
- UI design (Figma): https://www.figma.com/design/dKayU6lh0KW1tVUFsYezQx/%D8%AF%D8%B1%D8%A8?node-id=0-1&t=I2bWTXcQeoF3SmFt-1

## Status
Sprint 1 implementation is in progress.

## Backend API
The backend currently provides passenger and driver registration, login with MySQL persistence,
bcrypt password hashing, JWT access tokens with rotating refresh sessions, account lockout after
repeated failed logins, and a local map-service adapter for route estimates.

1. Create a MySQL database named `goride`.
2. Run `database/migrations/001_create_auth_tables.sql`, then
   `database/migrations/002_auth_sessions_and_drivers.sql` against it, in order.
3. Copy `backend/.env.example` to `backend/.env`, set the database connection values,
   and replace `JWT_SECRET` with a random value of at least 32 characters.
4. From `backend`, run `npm install`, `npm test`, and `npm start`.

Endpoints:
- `POST /api/v1/auth/register` with `fullName` (or `name`), `email`, `phone`, and `password`.
  `role` defaults to `PASSENGER`; `DRIVER` registration also requires `licenseNumber`.
- `POST /api/v1/auth/login` with `email` and `password`.
- `POST /api/v1/auth/refresh` with the current `refreshToken`; a successful refresh rotates it.
- `GET /api/v1/places` to list the supported local places and coordinates.

Registration and login return a signed JWT and a user object that excludes the password hash.
Login also returns a refresh token valid for seven days; refreshing rotates that token. Five
consecutive invalid passwords lock the account for 15 minutes.
The map adapter estimates distance with a local straight-line approximation and a road factor;
it does not call an external map provider.
