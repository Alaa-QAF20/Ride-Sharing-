ALTER TABLE users
  ADD COLUMN failed_logins TINYINT UNSIGNED NOT NULL DEFAULT 0,
  ADD COLUMN locked_until DATETIME NULL;

CREATE TABLE IF NOT EXISTS drivers (
  driver_id INT NOT NULL,
  license_number VARCHAR(30) NOT NULL,
  approval_status ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  availability ENUM('OFFLINE', 'AVAILABLE', 'BUSY') NOT NULL DEFAULT 'OFFLINE',
  current_lat DECIMAL(9,6) NULL,
  current_lng DECIMAL(9,6) NULL,
  PRIMARY KEY (driver_id),
  UNIQUE KEY uq_drivers_license_number (license_number),
  CONSTRAINT fk_drivers_user
    FOREIGN KEY (driver_id) REFERENCES users (user_id)
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_sessions (
  session_id BIGINT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  refresh_token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (session_id),
  UNIQUE KEY uq_login_sessions_refresh_token_hash (refresh_token_hash),
  KEY idx_login_sessions_user_id (user_id),
  CONSTRAINT fk_login_sessions_user
    FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARACTER SET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
