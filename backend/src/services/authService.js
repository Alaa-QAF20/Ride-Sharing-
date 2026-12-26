const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const AppError = require('../errors/AppError');
const userRepository = require('../repositories/userRepository');

const PASSWORD_ROUNDS = 12;

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET must be set to at least 32 characters.');
  }
  return secret;
}

function createToken(user) {
  return jwt.sign(
    { role: user.role },
    getJwtSecret(),
    {
      subject: String(user.user_id),
      expiresIn: process.env.JWT_EXPIRES_IN || '1h',
      issuer: 'goride-api',
      audience: 'goride-client',
    },
  );
}

function validateRegistration(input) {
  const { fullName, email, phone, password } = input || {};
  if (![fullName, email, phone, password].every((value) => typeof value === 'string')) {
    throw new AppError(400, 'Full name, email, phone, and password are required.');
  }

  const normalized = {
    fullName: fullName.trim(),
    email: email.trim().toLowerCase(),
    phone: phone.trim(),
    password,
  };

  if (
    !normalized.fullName
    || normalized.fullName.length > 100
    || normalized.email.length > 120
    || normalized.phone.length > 20
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized.email)
    || normalized.phone.length === 0
    || normalized.password.length < 8
    || Buffer.byteLength(normalized.password, 'utf8') > 72
  ) {
    throw new AppError(400, 'Registration details are invalid.');
  }

  return normalized;
}

function validateLogin(input) {
  const { email, password } = input || {};
  if (
    typeof email !== 'string'
    || typeof password !== 'string'
    || !email.trim()
    || !password
  ) {
    throw new AppError(400, 'Email and password are required.');
  }

  return { email: email.trim().toLowerCase(), password };
}

function createAuthService(pool) {
  getJwtSecret();

  async function register(input) {
    const user = validateRegistration(input);
    const passwordHash = await bcrypt.hash(user.password, PASSWORD_ROUNDS);
    const connection = await pool.getConnection();
    let transactionStarted = false;

    try {
      await connection.beginTransaction();
      transactionStarted = true;
      const createdUser = await userRepository.createPassenger(connection, {
        ...user,
        passwordHash,
      });
      const token = createToken(createdUser);
      await connection.commit();
      transactionStarted = false;
      return { user: createdUser, token };
    } catch (error) {
      if (transactionStarted) {
        await connection.rollback();
      }
      if (error.code === 'ER_DUP_ENTRY') {
        throw new AppError(409, 'An account with this email or phone already exists.');
      }
      throw error;
    } finally {
      connection.release();
    }
  }

  async function login(input) {
    const credentials = validateLogin(input);
    const [rows] = await pool.execute(
      `SELECT user_id, full_name, email, phone, password_hash, role, account_status
         FROM users
        WHERE email = ?
        LIMIT 1`,
      [credentials.email],
    );
    const user = rows[0];

    if (!user || !(await bcrypt.compare(credentials.password, user.password_hash))) {
      throw new AppError(401, 'Invalid email or password.');
    }
    if (user.account_status !== 'ACTIVE') {
      throw new AppError(403, 'This account is suspended.');
    }

    const safeUser = {
      user_id: user.user_id,
      full_name: user.full_name,
      email: user.email,
      phone: user.phone,
      role: user.role,
    };
    return { user: safeUser, token: createToken(safeUser) };
  }

  return { login, register };
}

module.exports = { createAuthService, validateLogin, validateRegistration };
