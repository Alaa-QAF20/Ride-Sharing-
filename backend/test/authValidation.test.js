const test = require('node:test');
const assert = require('node:assert/strict');
const AppError = require('../src/errors/AppError');
const { validateLogin, validateRegistration } = require('../src/services/authService');

test('registration normalizes email and trims identity fields', () => {
  assert.deepEqual(
    validateRegistration({
      fullName: '  Alaa Natsha  ',
      email: '  ALAA@example.com ',
      phone: ' 0591234567 ',
      password: 'secure-pass',
    }),
    {
      fullName: 'Alaa Natsha',
      email: 'alaa@example.com',
      phone: '0591234567',
      password: 'secure-pass',
      role: 'PASSENGER',
      licenseNumber: '',
    },
  );
});

test('registration rejects short passwords and incomplete fields', () => {
  assert.throws(
    () => validateRegistration({
      fullName: 'Alaa',
      email: 'alaa@example.com',
      phone: '0591234567',
      password: 'short',
    }),
    (error) => error instanceof AppError && error.status === 400,
  );
  assert.throws(
    () => validateRegistration({ email: 'alaa@example.com' }),
    (error) => error instanceof AppError && error.status === 400,
  );
  assert.throws(
    () => validateRegistration({
      name: 'Alaa',
      email: 'alaa@example.com',
      phone: '0591234567',
      password: 'secure-pass',
      role: 'ADMIN',
    }),
    (error) => error instanceof AppError && error.code === 'VALIDATION',
  );
  assert.throws(
    () => validateRegistration({
      name: 'Alaa',
      email: 'alaa@example.com',
      phone: '0591234567',
      password: 'secure-pass',
      role: 'DRIVER',
    }),
    (error) => error instanceof AppError && error.code === 'VALIDATION',
  );
});

test('login normalizes email and rejects missing credentials', () => {
  assert.deepEqual(
    validateLogin({ email: ' ALAA@example.com ', password: 'secret' }),
    { email: 'alaa@example.com', password: 'secret' },
  );
  assert.throws(
    () => validateLogin({ email: 'alaa@example.com' }),
    (error) => error instanceof AppError && error.status === 400,
  );
});
