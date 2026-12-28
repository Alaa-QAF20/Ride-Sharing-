process.env.DB_FILE = ':memory:';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../app');
const db = require('../../database/db');
const { createToken } = require('../middleware/auth');

let server;
let base;

before(async () => {
  db.prepare(`INSERT INTO ride_requests
    (request_id, user_id, pickup_lat, pickup_lng, destination_lat, destination_lng, vehicle_type)
    VALUES (?, 'u-pass', 31.5, 35.1, 31.7, 35.2, 'ECONOMY')`).run('ride-completed');
  db.prepare(`INSERT INTO ride_requests
    (request_id, user_id, pickup_lat, pickup_lng, destination_lat, destination_lng, vehicle_type, status)
    VALUES (?, 'u-pass', 31.5, 35.1, 31.7, 35.2, 'ECONOMY', 'CANCELLED')`).run('ride-cancelled');
  db.prepare(`INSERT INTO trips
    (trip_id, request_id, driver_id, status, final_fare, payment_status, created_at)
    VALUES ('trip-completed', 'ride-completed', 'u-driver', 'COMPLETED', 21.75, 'PAID', '2026-02-01 10:00:00')`).run();
  db.prepare(`INSERT INTO trips
    (trip_id, request_id, driver_id, status, created_at)
    VALUES ('trip-cancelled', 'ride-cancelled', 'u-driver', 'ASSIGNED', '2026-02-01 11:00:00')`).run();
  db.prepare(`INSERT INTO payments
    (payment_id, trip_id, method, status, amount, provider_ref, created_at)
    VALUES ('payment-1', 'trip-completed', 'CARD', 'PAID', 21.75, 'SIM-12345678', '2026-02-01 10:00:00')`).run();

  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
});

after(() => new Promise((resolve, reject) => {
  server.close((error) => (error ? reject(error) : resolve()));
}));

async function get(url, userId) {
  const response = await fetch(`${base}${url}`, {
    headers: { Authorization: `Bearer ${createToken({ user_id: userId })}` },
  });
  return { status: response.status, body: await response.json() };
}

test('only admins can monitor trips and payments', async () => {
  assert.equal((await get('/admin/trips', 'u-pass')).status, 403);
  assert.equal((await get('/admin/payments', 'u-driver')).status, 403);

  const trips = await get('/admin/trips', 'u-admin');
  assert.equal(trips.status, 200);
  assert.deepEqual(trips.body.map((trip) => trip.status), ['CANCELLED', 'COMPLETED']);
  assert.equal(trips.body[1].passenger, 'Demo Passenger');
  assert.equal(trips.body[1].driver, 'Demo Driver');
  assert.equal(trips.body[1].finalFare, 21.75);

  const cancelled = await get('/admin/trips?status=CANCELLED&date=2026-02-01', 'u-admin');
  assert.equal(cancelled.status, 200);
  assert.deepEqual(cancelled.body.map((trip) => trip.tripId), ['trip-cancelled']);

  const payments = await get('/admin/payments?status=PAID&date=2026-02-01', 'u-admin');
  assert.equal(payments.status, 200);
  assert.deepEqual(payments.body.map((payment) => payment.paymentId), ['payment-1']);
});
