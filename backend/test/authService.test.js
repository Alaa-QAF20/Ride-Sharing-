const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { createAuthService } = require('../src/services/authService');

const jwtSecret = 'test-secret-that-is-long-enough-for-jwt-signing';
process.env.JWT_SECRET = jwtSecret;

test('registration stores a password hash and commits the user and passenger together', async () => {
  const statements = [];
  let committed = false;
  const connection = {
    beginTransaction: async () => {},
    execute: async (sql, values) => {
      statements.push({ sql, values });
      if (sql.startsWith('INSERT INTO users')) {
        return [{ insertId: 23 }, []];
      }
      return [[], []];
    },
    commit: async () => { committed = true; },
    rollback: async () => {},
    release: () => {},
  };
  const service = createAuthService({ getConnection: async () => connection });

  const result = await service.register({
    fullName: 'Alaa Natsha',
    email: 'alaa@example.com',
    phone: '0591234567',
    password: 'secure-pass',
  });

  assert.equal(committed, true);
  assert.equal(statements.length, 2);
  assert.notEqual(statements[0].values[3], 'secure-pass');
  assert.equal(await bcrypt.compare('secure-pass', statements[0].values[3]), true);
  assert.equal(result.user.user_id, 23);
  assert.equal('password_hash' in result.user, false);
  assert.equal(jwt.verify(result.token, jwtSecret, {
    issuer: 'goride-api',
    audience: 'goride-client',
  }).sub, '23');
});

test('login rejects invalid credentials and suspended accounts', async () => {
  const passwordHash = await bcrypt.hash('secure-pass', 4);
  let accountStatus = 'ACTIVE';
  const pool = {
    execute: async () => [[{
      user_id: 23,
      full_name: 'Alaa Natsha',
      email: 'alaa@example.com',
      phone: '0591234567',
      password_hash: passwordHash,
      role: 'PASSENGER',
      account_status: accountStatus,
    }], []],
  };
  const service = createAuthService(pool);

  await assert.rejects(
    service.login({ email: 'alaa@example.com', password: 'wrong-pass' }),
    (error) => error.status === 401,
  );
  accountStatus = 'SUSPENDED';
  await assert.rejects(
    service.login({ email: 'alaa@example.com', password: 'secure-pass' }),
    (error) => error.status === 403,
  );
});
