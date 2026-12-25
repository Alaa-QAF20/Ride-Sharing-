-- GoRide database (SRS section 7). SQLite.
CREATE TABLE IF NOT EXISTS users (
  user_id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, phone TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('PASSENGER','DRIVER','ADMIN')),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','SUSPENDED')),
  failed_logins INTEGER NOT NULL DEFAULT 0, locked_until INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS login_sessions (
  user_id TEXT NOT NULL REFERENCES users(user_id), refresh_token_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS vehicle_types (
  type TEXT PRIMARY KEY, base_fare REAL NOT NULL, per_km REAL NOT NULL, per_minute REAL NOT NULL, seats INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS drivers (
  driver_id TEXT PRIMARY KEY REFERENCES users(user_id),
  availability TEXT NOT NULL DEFAULT 'UNAVAILABLE' CHECK (availability IN ('AVAILABLE','UNAVAILABLE')),
  approval_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (approval_status IN ('PENDING','APPROVED','REJECTED')),
  current_lat REAL NOT NULL DEFAULT 31.5326, current_lng REAL NOT NULL DEFAULT 35.0998, avg_rating REAL
);
CREATE TABLE IF NOT EXISTS driver_documents (
  document_id TEXT PRIMARY KEY, driver_id TEXT NOT NULL REFERENCES drivers(driver_id),
  type TEXT NOT NULL, file_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED'))
);
CREATE TABLE IF NOT EXISTS vehicles (
  vehicle_id TEXT PRIMARY KEY, driver_id TEXT NOT NULL REFERENCES drivers(driver_id),
  vehicle_type TEXT NOT NULL REFERENCES vehicle_types(type), plate_number TEXT NOT NULL, model TEXT NOT NULL,
  approval_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (approval_status IN ('PENDING','APPROVED','REJECTED'))
);
CREATE TABLE IF NOT EXISTS ride_requests (
  request_id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(user_id),
  pickup_lat REAL NOT NULL, pickup_lng REAL NOT NULL, destination_lat REAL NOT NULL, destination_lng REAL NOT NULL,
  vehicle_type TEXT NOT NULL REFERENCES vehicle_types(type),
  status TEXT NOT NULL DEFAULT 'REQUESTED'
    CHECK (status IN ('REQUESTED','SEARCHING','DRIVER_OFFERED','MATCHED','UNMATCHED','CANCELLED')),
  estimated_fare REAL, estimated_eta INTEGER, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS driver_offers (
  offer_id TEXT PRIMARY KEY, request_id TEXT NOT NULL REFERENCES ride_requests(request_id),
  driver_id TEXT NOT NULL REFERENCES drivers(driver_id),
  status TEXT NOT NULL DEFAULT 'OFFERED' CHECK (status IN ('OFFERED','ACCEPTED','REJECTED','EXPIRED')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS trips (
  trip_id TEXT PRIMARY KEY, request_id TEXT NOT NULL UNIQUE REFERENCES ride_requests(request_id),
  driver_id TEXT NOT NULL REFERENCES drivers(driver_id),
  status TEXT NOT NULL DEFAULT 'ASSIGNED' CHECK (status IN ('ASSIGNED','DRIVER_ARRIVED','IN_PROGRESS','COMPLETED')),
  started_at TEXT, completed_at TEXT, final_fare REAL,
  payment_status TEXT NOT NULL DEFAULT 'UNPAID' CHECK (payment_status IN ('UNPAID','PAID')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS payments (
  payment_id TEXT PRIMARY KEY, trip_id TEXT NOT NULL REFERENCES trips(trip_id),
  method TEXT NOT NULL CHECK (method IN ('CASH','CARD')),
  status TEXT NOT NULL CHECK (status IN ('PENDING','PAID','FAILED')),
  amount REAL NOT NULL, provider_ref TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS receipts (
  receipt_id TEXT PRIMARY KEY, payment_id TEXT NOT NULL UNIQUE REFERENCES payments(payment_id),
  issued_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS ratings (
  rating_id TEXT PRIMARY KEY, trip_id TEXT NOT NULL UNIQUE REFERENCES trips(trip_id),
  score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 5), feedback TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS complaints (
  complaint_id TEXT PRIMARY KEY, trip_id TEXT NOT NULL REFERENCES trips(trip_id),
  user_id TEXT NOT NULL REFERENCES users(user_id), description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','UNDER_REVIEW','RESOLVED')),
  resolution_note TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
