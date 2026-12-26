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
The backend currently provides passenger registration and login with MySQL persistence,
bcrypt password hashing, JWT access tokens, and a local map-service adapter for route estimates.

1. Create a MySQL database named `goride`.
2. Run `database/migrations/001_create_auth_tables.sql` against it.
3. Copy `backend/.env.example` to `backend/.env`, set the database connection values,
   and replace `JWT_SECRET` with a random value of at least 32 characters.
4. From `backend`, run `npm install`, `npm test`, and `npm start`.

Endpoints:
- `POST /api/v1/auth/register` with `fullName`, `email`, `phone`, and `password`.
- `POST /api/v1/auth/login` with `email` and `password`.
- `GET /api/v1/places` to list the supported local places and coordinates.

Authentication endpoints return a signed JWT and a user object that excludes the password hash.
The map adapter estimates distance with a local straight-line approximation and a road factor;
it does not call an external map provider.
