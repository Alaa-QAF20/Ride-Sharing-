// GR-25 / FR-13: a driver submits a vehicle and documents for review.
process.env.DB_FILE = ':memory:';
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const app = require('../app');
const db = require('../../database/db');
const { createToken } = require('../middleware/auth');

let server, base;
before(async () => {
  await new Promise(done => { server = app.listen(0, done); });
  base = `http://localhost:${server.address().port}/api/v1`;
});
after(() => server.close());

async function send(method, url, body, userId = 'u-driver') {
  const res = await fetch(base + url, {
    method, body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + createToken({ user_id: userId }) }
  });
  return { status: res.status, body: await res.json() };
}
const license = { type: 'LICENSE', fileUrl: 'https://example.com/a.pdf' };
const car = { vehicleType: 'VAN', plateNumber: '9-1111-B', model: 'Ford Transit' };

test('only a driver can submit', async () => {
  assert.equal((await send('POST', '/drivers/documents', license, 'u-pass')).status, 403);
  assert.equal((await send('PUT', '/drivers/me/vehicle', car, 'u-admin')).status, 403);
});
test('a document is stored as pending', async () => {
  const r = await send('POST', '/drivers/documents', license);
  assert.equal(r.status, 201);
  assert.equal(r.body.status, 'PENDING');
  const row = db.prepare('SELECT * FROM driver_documents WHERE document_id = ?').get(r.body.documentId);
  assert.equal(row.driver_id, 'u-driver');
  assert.equal(row.status, 'PENDING');
});
test('an invalid document is rejected', async () => {
  assert.equal((await send('POST', '/drivers/documents', { ...license, type: 'PHOTO' })).status, 400);
  assert.equal((await send('POST', '/drivers/documents', { ...license, fileUrl: 'javascript:alert(1)' })).status, 400);
  assert.equal((await send('POST', '/drivers/documents', {})).status, 400);
});
test('incomplete vehicle details are rejected and change nothing', async () => {
  assert.equal((await send('PUT', '/drivers/me/vehicle', { ...car, plateNumber: '' })).status, 400);
  assert.equal((await send('PUT', '/drivers/me/vehicle', { ...car, vehicleType: 'BUS' })).status, 400);
  assert.equal(db.prepare("SELECT approval_status AS s FROM drivers WHERE driver_id = 'u-driver'").get().s, 'APPROVED');
});
test('a new vehicle replaces the old one and needs approval again', async () => {
  assert.deepEqual(await send('PUT', '/drivers/me/vehicle', car), { status: 200, body: { vehicleType: 'VAN', status: 'PENDING' } });
  const cars = db.prepare("SELECT * FROM vehicles WHERE driver_id = 'u-driver'").all();
  assert.equal(cars.length, 1);
  assert.equal(cars[0].plate_number, '9-1111-B');
  assert.equal(cars[0].approval_status, 'PENDING');
  const driver = db.prepare("SELECT * FROM drivers WHERE driver_id = 'u-driver'").get();
  assert.equal(driver.approval_status, 'PENDING');
  assert.equal(driver.availability, 'UNAVAILABLE');
});
