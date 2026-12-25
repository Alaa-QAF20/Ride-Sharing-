// GR-9 / NFR-08: every role is checked on the server.
process.env.DB_FILE = ':memory:';
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const express = require('express');
const jwt = require('jsonwebtoken');
const db = require('../../database/db');
const { createToken, requireRole } = require('../middleware/auth');

let server, base;
before(async () => {
  const app = express();
  app.get('/admin', requireRole('ADMIN'), (req, res) => res.json({ role: req.user.role }));
  app.get('/trips', requireRole('PASSENGER', 'DRIVER'), (req, res) => res.json({ role: req.user.role }));
  await new Promise(done => { server = app.listen(0, done); });
  base = `http://localhost:${server.address().port}`;
});
after(() => server.close());

async function get(url, token) {
  const res = await fetch(base + url, { headers: token ? { Authorization: 'Bearer ' + token } : {} });
  return { status: res.status, body: await res.json() };
}
const tokenOf = id => createToken({ user_id: id });

test('401 without a token or with a wrong one', async () => {
  const none = await get('/admin');
  assert.equal(none.status, 401);
  assert.equal(none.body.error.code, 'NOT_LOGGED_IN');
  assert.equal((await get('/admin', 'abc')).status, 401);
  assert.equal((await get('/admin', jwt.sign({ id: 'u-admin' }, 'another-secret'))).status, 401);
});
test('403 for the wrong role', async () => {
  for (const id of ['u-pass', 'u-driver']) {
    const r = await get('/admin', tokenOf(id));
    assert.equal(r.status, 403);
    assert.equal(r.body.error.code, 'WRONG_ROLE');
  }
  assert.equal((await get('/trips', tokenOf('u-admin'))).status, 403);
});
test('200 for each allowed role', async () => {
  assert.deepEqual(await get('/admin', tokenOf('u-admin')), { status: 200, body: { role: 'ADMIN' } });
  assert.deepEqual(await get('/trips', tokenOf('u-pass')), { status: 200, body: { role: 'PASSENGER' } });
  assert.deepEqual(await get('/trips', tokenOf('u-driver')), { status: 200, body: { role: 'DRIVER' } });
});
test('a suspended user is refused even with a valid token (BR-12)', async () => {
  const token = tokenOf('u-pass');
  db.prepare("UPDATE users SET status = 'SUSPENDED' WHERE user_id = 'u-pass'").run();
  assert.equal((await get('/trips', token)).status, 401);
});
