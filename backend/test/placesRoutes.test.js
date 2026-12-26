const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const createApp = require('../src/app');
const { PLACES } = require('../src/adapters/mapAdapter');

test('GET /api/v1/places returns the supported place names and coordinates', async (context) => {
  const app = createApp({});
  const server = app.listen(0);
  await once(server, 'listening');
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/places`);
  const places = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(
    places,
    Object.entries(PLACES).map(([name, point]) => ({ name, ...point })),
  );
});
