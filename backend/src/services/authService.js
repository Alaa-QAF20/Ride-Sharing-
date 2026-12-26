const bcrypt = require('bcrypt');
const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const AppError = require('../errors/AppError');
const userRepository = require('../repositories/userRepository');

const PASSWORD_ROUNDS = 12;
const REFRESH_TOKEN_PATTERN = /^[a-f0-9]{64}$/i;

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

function createRefreshToken() {
  return crypto.randomBytes(32).toString('hex');
}

function hashRefreshToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function validateRegistration(input) {
  const { email, phone, password } = input || {};
  const fullName = input && (input.fullName || input.name);
  const role = input && input.role ? input.role : 'PASSENGER';
  const licenseNumber = input && typeof input.licenseNumber === 'string'
    ? input.licenseNumber.trim()
    : '';

  if (![fullName, email, phone, password].every((value) => typeof value === 'string')) {
    throw new AppError(
      400,
      'Name, email, phone, and password are required.',
      'VALIDATION',
    );
  }

  const normalized = {
    fullName: fullName.trim(),
    email: email.trim().toLowerCase(),
    phone: phone.trim(),
    password,
    role,
    licenseNumber,
  };

  if (
    !['PASSENGER', 'DRIVER'].includes(normalized.role)
    || !normalized.fullName
    || normalized.fullName.length > 100
    || normalized.email.length > 120
    || normalized.phone.length > 20
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized.email)
    || normalized.phone.length === 0
    || normalized.password.length < 8
    || Buffer.byteLength(normalized.password, 'utf8') > 72
  ) {
    throw new AppError(400, 'Registration details are invalid.', 'VALIDATION');
  }
  if (normalized.role === 'DRIVER'
    && (!normalized.licenseNumber || normalized.licenseNumber.length > 30)) {
    throw new AppError(
      400,
      'A valid license number is required to register as a driver.',
      'VALIDATION',
    );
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
    throw new AppError(400, 'Email and password are required.', 'VALIDATION');
  }

  return { email: email.trim().toLowerCase(), password };
}

function validateRefreshToken(input) {
  const token = input && input.refreshToken;
  if (typeof token !== 'string' || !REFRESH_TOKEN_PATTERN.test(token)) {
    throw new AppError(401, 'Please log in.', 'NOT_LOGGED_IN');
  }
  return token;
}

function toPublicUser(user) {
  return {
    user_id: user.user_id,
    full_name: user.full_name,
    email: user.email,
    phone: user.phone,
    role: user.role,
  };
}

function isLocked(lockedUntil) {
  return lockedUntil && new Date(lockedUntil).getTime() > Date.now();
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
      const createdUser = await userRepository.createUser(connection, {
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
        throw new AppError(
          409,
          'An account with this email, phone, or license number already exists.',
          'CONFLICT',
        );
      }
      throw error;
    } finally {
      connection.release();
    }
  }

  async function login(input) {
    const credentials = validateLogin(input);
    const connection = await pool.getConnection();
    let transactionStarted = false;

    try {
      await connection.beginTransaction();
      transactionStarted = true;
      const user = await userRepository.findByEmail(connection, credentials.email, true);

      if (!user) {
        await connection.commit();
        transactionStarted = false;
        throw new AppError(401, 'Invalid email or password.', 'WRONG_LOGIN');
      }
      if (isLocked(user.locked_until)) {
        await connection.commit();
        transactionStarted = false;
        throw new AppError(
          401,
          'Too many attempts. Try again in 15 minutes.',
          'LOCKED',
        );
      }
      if (!(await bcrypt.compare(credentials.password, user.password_hash))) {
        await userRepository.recordFailedLogin(connection, user.user_id);
        await connection.commit();
        transactionStarted = false;
        throw new AppError(401, 'Invalid email or password.', 'WRONG_LOGIN');
      }
      if (user.account_status !== 'ACTIVE') {
        await connection.commit();
        transactionStarted = false;
        throw new AppError(403, 'This account is suspended.', 'SUSPENDED');
      }

      const safeUser = toPublicUser(user);
      const refreshToken = createRefreshToken();
      const accessToken = createToken(safeUser);
      await userRepository.resetFailedLogins(connection, user.user_id);
      await userRepository.createLoginSession(
        connection,
        user.user_id,
        hashRefreshToken(refreshToken),
      );
      await connection.commit();
      transactionStarted = false;
      return {
        user: safeUser,
        token: accessToken,
        accessToken,
        refreshToken,
        role: safeUser.role,
      };
    } catch (error) {
      if (transactionStarted) {
        await connection.rollback();
      }
      throw error;
    } finally {
      connection.release();
    }
  }

  async function refresh(input) {
    const refreshToken = validateRefreshToken(input);
    const connection = await pool.getConnection();
    let transactionStarted = false;

    try {
      await connection.beginTransaction();
      transactionStarted = true;
      const session = await userRepository.findLoginSessionByHash(
        connection,
        hashRefreshToken(refreshToken),
      );
      if (!session) {
        await connection.commit();
        transactionStarted = false;
        throw new AppError(401, 'Please log in.', 'NOT_LOGGED_IN');
      }
      if (session.account_status !== 'ACTIVE') {
        await connection.commit();
        transactionStarted = false;
        throw new AppError(403, 'This account is suspended.', 'SUSPENDED');
      }

      const nextRefreshToken = createRefreshToken();
      const accessToken = createToken(session);
      await userRepository.rotateLoginSession(
        connection,
        session.session_id,
        hashRefreshToken(nextRefreshToken),
      );
      await connection.commit();
      transactionStarted = false;
      return {
        accessToken,
        refreshToken: nextRefreshToken,
        role: session.role,
      };
    } catch (error) {
      if (transactionStarted) {
        await connection.rollback();
      }
      throw error;
    } finally {
      connection.release();
    }
  }

  return { login, refresh, register };
}

module.exports = {
  createAuthService,
  validateLogin,
  validateRefreshToken,
  validateRegistration,
};
