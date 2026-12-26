const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { createAuthService } = require('../src/services/authService');

const jwtSecret = 'test-secret-that-is-long-enough-for-jwt-signing';
process.env.JWT_SECRET = jwtSecret;

function createFakePool(options = {}) {
  const state = {
    accountStatus: options.accountStatus || 'ACTIVE',
    failedLogins: 0,
    lockedUntil: null,
    passwordHash: options.passwordHash,
    role: options.role || 'PASSENGER',
    refreshTokenHash: null,
    sessionExpiresAt: 0,
    statements: [],
  };

  const connection = {
    beginTransaction: async () => {},
    execute: async (sql, values = []) => {
      state.statements.push({ sql, values });
      if (sql.includes('FROM users') && sql.includes('WHERE email')) {
        return state.passwordHash
          ? [[{
            user_id: 23,
            full_name: 'Alaa Natsha',
            email: 'alaa@example.com',
            phone: '0591234567',
            password_hash: state.passwordHash,
            role: state.role,
            account_status: state.accountStatus,
            failed_logins: state.failedLogins,
            locked_until: state.lockedUntil,
          }], []]
          : [[], []];
      }
      if (sql.startsWith('INSERT INTO users')) {
        state.role = values[4];
        return [{ insertId: 23 }, []];
      }
      if (sql.startsWith('UPDATE users') && sql.includes('failed_logins + 1')) {
        if (state.failedLogins + 1 >= 5) {
          state.failedLogins = 0;
          state.lockedUntil = new Date(Date.now() + 15 * 60 * 1000);
        } else {
          state.failedLogins += 1;
        }
      } else if (sql.startsWith('UPDATE users SET failed_logins = 0')) {
        state.failedLogins = 0;
        state.lockedUntil = null;
      } else if (sql.startsWith('INSERT INTO login_sessions')) {
        state.refreshTokenHash = values[1];
        state.sessionExpiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
      } else if (sql.startsWith('SELECT s.session_id')) {
        if (values[0] === state.refreshTokenHash && state.sessionExpiresAt > Date.now()) {
          return [[{
            session_id: 5,
            user_id: 23,
            role: state.role,
            account_status: state.accountStatus,
          }], []];
        }
        return [[], []];
      } else if (sql.startsWith('UPDATE login_sessions')) {
        state.refreshTokenHash = values[0];
        state.sessionExpiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
      }
      return [{ affectedRows: 1 }, []];
    },
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
  };

  return {
    pool: { getConnection: async () => connection },
    state,
  };
}

test('registration hashes passwords and creates passenger accounts transactionally', async () => {
  const { pool, state } = createFakePool();
  const service = createAuthService(pool);

  const result = await service.register({
    fullName: 'Alaa Natsha',
    email: 'alaa@example.com',
    phone: '0591234567',
    password: 'secure-pass',
  });

  const userInsert = state.statements.find(({ sql }) => sql.startsWith('INSERT INTO users'));
  assert.notEqual(userInsert.values[3], 'secure-pass');
  assert.equal(await bcrypt.compare('secure-pass', userInsert.values[3]), true);
  assert.ok(state.statements.some(({ sql }) => sql.startsWith('INSERT INTO passengers')));
  assert.equal(result.user.user_id, 23);
  assert.equal('password_hash' in result.user, false);
  assert.equal(jwt.verify(result.token, jwtSecret, {
    issuer: 'goride-api',
    audience: 'goride-client',
  }).sub, '23');
});

test('driver registration creates a driver account with its license number', async () => {
  const { pool, state } = createFakePool();
  const service = createAuthService(pool);

  const result = await service.register({
    name: 'Alaa Natsha',
    email: 'alaa@example.com',
    phone: '0591234567',
    password: 'secure-pass',
    role: 'DRIVER',
    licenseNumber: 'LIC-123',
  });

  assert.equal(result.user.role, 'DRIVER');
  assert.ok(state.statements.some(({ sql, values }) => (
    sql.startsWith('INSERT INTO drivers') && values[1] === 'LIC-123'
  )));
});

test('login rejects invalid credentials, locks repeated failures, and blocks suspended users', async () => {
  const passwordHash = await bcrypt.hash('secure-pass', 4);
  const { pool, state } = createFakePool({ passwordHash });
  const service = createAuthService(pool);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    await assert.rejects(
      service.login({ email: 'alaa@example.com', password: 'wrong-pass' }),
      (error) => error.status === 401 && error.code === 'WRONG_LOGIN',
    );
  }
  assert.ok(state.lockedUntil.getTime() > Date.now());
  await assert.rejects(
    service.login({ email: 'alaa@example.com', password: 'secure-pass' }),
    (error) => error.status === 401 && error.code === 'LOCKED',
  );

  state.lockedUntil = null;
  state.accountStatus = 'SUSPENDED';
  await assert.rejects(
    service.login({ email: 'alaa@example.com', password: 'secure-pass' }),
    (error) => error.status === 403 && error.code === 'SUSPENDED',
  );
});

test('login issues hashed refresh sessions and refresh rotates one-time tokens', async () => {
  const passwordHash = await bcrypt.hash('secure-pass', 4);
  const { pool, state } = createFakePool({ passwordHash });
  const service = createAuthService(pool);

  const loginResult = await service.login({
    email: 'alaa@example.com',
    password: 'secure-pass',
  });
  const originalRefreshToken = loginResult.refreshToken;
  assert.equal(loginResult.accessToken, loginResult.token);
  assert.notEqual(state.refreshTokenHash, originalRefreshToken);
  assert.equal(state.refreshTokenHash.length, 64);

  const refreshed = await service.refresh({ refreshToken: originalRefreshToken });
  assert.notEqual(refreshed.refreshToken, originalRefreshToken);
  assert.notEqual(state.refreshTokenHash, originalRefreshToken);
  await assert.rejects(
    service.refresh({ refreshToken: originalRefreshToken }),
    (error) => error.status === 401 && error.code === 'NOT_LOGGED_IN',
  );
});
