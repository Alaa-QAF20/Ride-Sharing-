const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const createApp = require('../src/app');

test('POST /api/v1/auth/refresh calls the refresh service', async (context) => {
  const app = createApp({
    register: async () => ({}),
    login: async () => ({}),
    refresh: async ({ refreshToken }) => ({
      accessToken: 'new-access-token',
      refreshToken: `rotated-${refreshToken}`,
    }),
  });
  const server = app.listen(0);
  await once(server, 'listening');
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));

  const response = await fetch(
    `http://127.0.0.1:${server.address().port}/api/v1/auth/refresh`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: 'old-token' }),
    },
  );
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(payload, {
    accessToken: 'new-access-token',
    refreshToken: 'rotated-old-token',
  });
});
