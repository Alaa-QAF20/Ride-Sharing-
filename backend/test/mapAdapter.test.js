const test = require('node:test');
const assert = require('node:assert/strict');
const AppError = require('../src/errors/AppError');
const { PLACES, isPoint, route } = require('../src/adapters/mapAdapter');

test('map adapter validates points and estimates road distance and travel time', () => {
  assert.equal(isPoint(PLACES.Hebron), true);
  assert.equal(isPoint({ lat: 91, lng: 35 }), false);

  const estimate = route(PLACES.Hebron, PLACES.Halhul);
  assert.ok(estimate.km > 6 && estimate.km < 8);
  assert.equal(estimate.minutes, estimate.km / 40 * 60);
});

test('map adapter rejects invalid route coordinates', () => {
  assert.throws(
    () => route({ lat: '31.5', lng: 35 }, PLACES.Hebron),
    (error) => error instanceof AppError && error.status === 400,
  );
});
