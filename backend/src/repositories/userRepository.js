async function findByEmail(connection, email) {
  const [rows] = await connection.execute(
    `SELECT user_id, full_name, email, phone, password_hash, role, account_status
       FROM users
      WHERE email = ?
      LIMIT 1`,
    [email],
  );

  return rows[0] || null;
}

async function createPassenger(connection, user) {
  const [result] = await connection.execute(
    `INSERT INTO users (full_name, email, phone, password_hash, role, account_status, created_at)
     VALUES (?, ?, ?, ?, 'PASSENGER', 'ACTIVE', NOW())`,
    [user.fullName, user.email, user.phone, user.passwordHash],
  );

  await connection.execute(
    'INSERT INTO passengers (passenger_id) VALUES (?)',
    [result.insertId],
  );

  return {
    user_id: result.insertId,
    full_name: user.fullName,
    email: user.email,
    phone: user.phone,
    role: 'PASSENGER',
  };
}

module.exports = { createPassenger, findByEmail };
