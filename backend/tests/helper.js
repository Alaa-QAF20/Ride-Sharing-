// Starts the system on an empty in-memory database.
process.env.DB_FILE = ':memory:';
const app = require('../app');

async function start() {
  const server = await new Promise(ok => { const s = app.listen(0, () => ok(s)); });
  const base = `http://localhost:${server.address().port}/api/v1`;
  async function call(method, url, body, token) {
    const res = await fetch(base + url, {
      method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: body && JSON.stringify(body)
    });
    return { status: res.status, body: await res.json() };
  }
  const login = async name => (await call('POST', '/auth/login', { email: `${name}@goride.test`, password: 'GoRide123' })).body.accessToken;
  return { call, login, stop: () => server.close() };
}
const HEBRON = { lat: 31.5326, lng: 35.0998 };
const BETHLEHEM = { lat: 31.7054, lng: 35.2024 };
module.exports = { start, HEBRON, BETHLEHEM };
