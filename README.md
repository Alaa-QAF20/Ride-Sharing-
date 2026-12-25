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
frontend/               HTML pages (Passenger, Driver, Admin)
backend/
  routes/               REST endpoints, one file for each feature
  services/             Business rules (pricing, matching, trip status)
  adapters/             Map and payment services (local simulation)
  middleware/           Login check and role-based access control
database/               Schema, demo data and connection (SQLite)
docs/                   SRS
```

## Run
Needs Node.js 22.13 or newer.
```
npm install
npm start
```
Open http://localhost:3000.

Demo accounts (password `GoRide123`): `passenger@goride.test`, `driver@goride.test`, `admin@goride.test`.

The map and the card payment are simulated. No real card is used.

## Project management
- Jira board: https://ppu-team-ok6vud5e.atlassian.net/jira/software/projects/GR/boards/3/backlog
- UI design (Figma): https://www.figma.com/design/dKayU6lh0KW1tVUFsYezQx/%D8%AF%D8%B1%D8%A8?node-id=0-1&t=I2bWTXcQeoF3SmFt-1

## Status
Phase 2 (SRS) is complete. Sprint 1 is implemented: database, login, roles, map adapter and vehicle options.
