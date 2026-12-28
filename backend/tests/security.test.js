const test = require('node:test');
const assert = require('node:assert');
const { start, HEBRON, BETHLEHEM } = require('./helper');

test('protected pages need login and the right role', async t => {
  const s = await start();
  t.after(s.stop);
  assert.equal((await s.call('GET', '/admin/trips')).status, 401);
  assert.equal((await s.call('GET', '/admin/trips', null, await s.login('passenger'))).status, 403);
  assert.equal((await s.call('GET', '/drivers/me/offers', null, await s.login('passenger'))).status, 403);
});

test('nobody can register as an administrator', async t => {
  const s = await start();
  t.after(s.stop);
  const r = await s.call('POST', '/auth/register', { name: 'x', email: 'x@x.co', phone: '1', password: '12345678', role: 'ADMIN' });
  assert.equal(r.status, 400);
});

test('five wrong passwords lock the account', async t => {
  const s = await start();
  t.after(s.stop);
  for (let i = 0; i < 5; i++) await s.call('POST', '/auth/login', { email: 'driver@goride.test', password: 'wrong' });
  const r = await s.call('POST', '/auth/login', { email: 'driver@goride.test', password: 'GoRide123' });
  assert.equal(r.body.error.code, 'LOCKED');
});

test('100 fare estimates at the same time take less than 2 seconds', async t => {
  const s = await start();
  t.after(s.stop);
  const begin = Date.now();
  const all = await Promise.all(Array.from({ length: 100 }, () =>
    s.call('POST', '/fares/estimate', { pickup: HEBRON, destination: BETHLEHEM, vehicleType: 'VAN' })));
  assert.ok(all.every(r => r.status === 200));
  assert.ok(Date.now() - begin < 2000);
});
