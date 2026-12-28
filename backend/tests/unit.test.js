process.env.DB_FILE = ':memory:';
const test = require('node:test');
const assert = require('node:assert');
const { calculateFare, estimate } = require('../services/pricing');
const { canMove } = require('../services/tripStatus');

test('fare = base + km + minutes', () => {
  assert.equal(calculateFare({ base_fare: 5, per_km: 2, per_minute: 0.2 }, 10, 15), 28);
});
test('estimate refuses the same pickup and destination', () => {
  const p = { lat: 31.5, lng: 35.1 };
  assert.ok(estimate(p, p, 'ECONOMY').error);
});
test('estimate refuses an unknown vehicle type', () => {
  assert.ok(estimate({ lat: 31.5, lng: 35.1 }, { lat: 31.7, lng: 35.2 }, 'PLANE').error);
});
test('trip status moves one step forward only', () => {
  assert.equal(canMove('ASSIGNED', 'DRIVER_ARRIVED'), true);
  assert.equal(canMove('ASSIGNED', 'COMPLETED'), false);
  assert.equal(canMove('COMPLETED', 'IN_PROGRESS'), false);
  assert.equal(canMove('COMPLETED', undefined), false);
});
