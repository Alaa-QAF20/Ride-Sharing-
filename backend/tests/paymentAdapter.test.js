const { test } = require('node:test');
const assert = require('node:assert/strict');
const { charge } = require('../adapters/paymentAdapter');

test('payment adapter simulates a valid token and positive amount', () => {
  const result = charge('tok_ok', 12.5);
  assert.equal(result.success, true);
  assert.match(result.reference, /^SIM-[0-9a-f]{8}$/);
});

test('payment adapter rejects invalid tokens and invalid amounts', () => {
  for (const [token, amount] of [
    ['tok_bad', 12.5],
    ['tok_ok', 0],
    ['tok_ok', -1],
    ['tok_ok', Number.POSITIVE_INFINITY],
    ['tok_ok', Number.NaN],
  ]) {
    assert.deepEqual(charge(token, amount), { success: false, reference: null });
  }
});
