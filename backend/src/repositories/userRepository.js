async function findByEmail(connection, email, forUpdate = false) {
  const [rows] = await connection.execute(
    `SELECT user_id, full_name, email, phone, password_hash, role, account_status,
            failed_logins, locked_until
       FROM users
      WHERE email = ?
      LIMIT 1${forUpdate ? ' FOR UPDATE' : ''}`,
    [email],
  );

  return rows[0] || null;
}

async function createUser(connection, user) {
  const [result] = await connection.execute(
    `INSERT INTO users (full_name, email, phone, password_hash, role, account_status, created_at)
     VALUES (?, ?, ?, ?, ?, 'ACTIVE', NOW())`,
    [user.fullName, user.email, user.phone, user.passwordHash, user.role],
  );

  if (user.role === 'PASSENGER') {
    await connection.execute(
      'INSERT INTO passengers (passenger_id) VALUES (?)',
      [result.insertId],
    );
  } else {
    await connection.execute(
      'INSERT INTO drivers (driver_id, license_number) VALUES (?, ?)',
      [result.insertId, user.licenseNumber],
    );
  }

  return {
    user_id: result.insertId,
    full_name: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
  };
}

async function recordFailedLogin(connection, userId) {
  await connection.execute(
    `UPDATE users
        SET locked_until = CASE
              WHEN failed_logins + 1 >= 5 THEN DATE_ADD(NOW(), INTERVAL 15 MINUTE)
              ELSE locked_until
            END,
            failed_logins = CASE
              WHEN failed_logins + 1 >= 5 THEN 0
              ELSE failed_logins + 1
            END
      WHERE user_id = ?`,
    [userId],
  );
}

async function resetFailedLogins(connection, userId) {
  await connection.execute(
    'UPDATE users SET failed_logins = 0, locked_until = NULL WHERE user_id = ?',
    [userId],
  );
}

async function createLoginSession(connection, userId, refreshTokenHash) {
  await connection.execute(
    `INSERT INTO login_sessions (user_id, refresh_token_hash, expires_at)
     VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 7 DAY))`,
    [userId, refreshTokenHash],
  );
}

async function findLoginSessionByHash(connection, refreshTokenHash) {
  const [rows] = await connection.execute(
    `SELECT s.session_id, u.user_id, u.role, u.account_status
       FROM login_sessions s
       JOIN users u ON u.user_id = s.user_id
      WHERE s.refresh_token_hash = ?
        AND s.expires_at > NOW()
      LIMIT 1
      FOR UPDATE`,
    [refreshTokenHash],
  );

  return rows[0] || null;
}

async function rotateLoginSession(connection, sessionId, refreshTokenHash) {
  await connection.execute(
    `UPDATE login_sessions
        SET refresh_token_hash = ?,
            expires_at = DATE_ADD(NOW(), INTERVAL 7 DAY)
      WHERE session_id = ?`,
    [refreshTokenHash, sessionId],
  );
}

module.exports = {
  createLoginSession,
  createUser,
  findByEmail,
  findLoginSessionByHash,
  recordFailedLogin,
  resetFailedLogins,
  rotateLoginSession,
};
