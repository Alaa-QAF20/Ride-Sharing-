process.env.DB_FILE = ':memory:';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../app');
const db = require('../../database/db');
const { createToken } = require('../middleware/auth');

let server;
let base;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
});

after(() => new Promise((resolve, reject) => {
  server.close((error) => (error ? reject(error) : resolve()));
}));

async function send(method, url, body, userId) {
  const response = await fetch(`${base}${url}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${createToken({ user_id: userId })}`,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: response.status, body: await response.json() };
}

const request = {
  pickup: { lat: 31.5326, lng: 35.0998 },
  destination: { lat: 31.7054, lng: 35.2024 },
  vehicleType: 'ECONOMY',
};

test('passengers can request a ride, view it, and cannot create a second active ride', async () => {
  assert.equal((await send('POST', '/ride-requests', request, 'u-driver')).status, 403);
  assert.equal((await send('POST', '/ride-requests', {
    ...request,
    vehicleType: 'INVALID',
  }, 'u-pass')).status, 400);

  const created = await send('POST', '/ride-requests', request, 'u-pass');
  assert.equal(created.status, 201);
  assert.equal(created.body.status, 'DRIVER_OFFERED');
  assert.ok(created.body.estimatedFare > 0);

  const stored = db.prepare(
    'SELECT * FROM ride_requests WHERE request_id = ?',
  ).get(created.body.requestId);
  assert.equal(stored.status, 'DRIVER_OFFERED');
  assert.ok(stored.estimated_eta > 0);

  const offer = db.prepare(
    'SELECT * FROM driver_offers WHERE request_id = ?',
  ).get(created.body.requestId);
  assert.equal(offer.status, 'OFFERED');

  assert.deepEqual(
    await send('GET', `/ride-requests/${created.body.requestId}`, undefined, 'u-pass'),
    {
      status: 200,
      body: {
        requestId: created.body.requestId,
        status: 'DRIVER_OFFERED',
        tripId: null,
        driver: null,
      },
    },
  );
  db.prepare(`INSERT INTO users (user_id, name, email, phone, password_hash, role)
    VALUES ('u-other', 'Other Passenger', 'other@goride.test', '0590000004', 'unused', 'PASSENGER')`).run();
  assert.equal(
    (await send('GET', `/ride-requests/${created.body.requestId}`, undefined, 'u-other')).status,
    404,
  );
  assert.equal((await send('POST', '/ride-requests', request, 'u-pass')).status, 409);
});
