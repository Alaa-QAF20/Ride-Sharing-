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
Phase 2 (SRS, architecture and planning). Implementation starts in Sprint 1.
