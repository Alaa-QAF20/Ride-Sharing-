// FR-03 / FR-13: register and log in.
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../../database/db');
const { createToken } = require('../middleware/auth');
const { fail } = require('../errors');

const hash = text => crypto.createHash('sha256').update(text).digest('hex');

router.post('/auth/register', (req, res) => {
  const { name, email, phone, password, role } = req.body || {};
  if (![name, email, phone, password].every(v => typeof v === 'string' && v.trim()))
    return fail(res, 400, 'VALIDATION', 'Name, email, phone and password are required');
  if (!/^\S+@\S+\.\S+$/.test(email)) return fail(res, 400, 'VALIDATION', 'Email is not valid');
  if (password.length < 8) return fail(res, 400, 'VALIDATION', 'Password must be at least 8 characters');
  // An administrator can never be created from public registration.
  if (!['PASSENGER', 'DRIVER'].includes(role)) return fail(res, 400, 'VALIDATION', 'Role must be PASSENGER or DRIVER');

  const mail = email.trim().toLowerCase();
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(mail)) return fail(res, 409, 'CONFLICT', 'Email is already registered');
  const id = crypto.randomUUID();
  db.prepare('INSERT INTO users (user_id, name, email, phone, password_hash, role) VALUES (?,?,?,?,?,?)')
    .run(id, name.trim(), mail, phone.trim(), bcrypt.hashSync(password, 10), role);
  if (role === 'DRIVER') db.prepare('INSERT INTO drivers (driver_id) VALUES (?)').run(id);
  res.status(201).json({ userId: id, role });
});

router.post('/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email || '').trim().toLowerCase());
  if (user && user.locked_until > Date.now())
    return fail(res, 401, 'LOCKED', 'Too many attempts. Try again in 15 minutes');
  if (!user || !bcrypt.compareSync(String(password || ''), user.password_hash)) {
    if (user) {
      const failed = user.failed_logins + 1; // 5 wrong passwords lock the account for 15 minutes
      db.prepare('UPDATE users SET failed_logins = ?, locked_until = ? WHERE user_id = ?')
        .run(failed >= 5 ? 0 : failed, failed >= 5 ? Date.now() + 15 * 60000 : 0, user.user_id);
    }
    return fail(res, 401, 'WRONG_LOGIN', 'Wrong email or password');
  }
  if (user.status !== 'ACTIVE') return fail(res, 403, 'SUSPENDED', 'This account is suspended');

  db.prepare('UPDATE users SET failed_logins = 0, locked_until = 0 WHERE user_id = ?').run(user.user_id);
  const refreshToken = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO login_sessions (user_id, refresh_token_hash, expires_at) VALUES (?,?,?)')
    .run(user.user_id, hash(refreshToken), Date.now() + 7 * 24 * 3600000);
  res.json({ accessToken: createToken(user), refreshToken, role: user.role });
});

router.post('/auth/refresh', (req, res) => {
  const session = db.prepare('SELECT user_id FROM login_sessions WHERE refresh_token_hash = ? AND expires_at > ?')
    .get(hash(String(req.body?.refreshToken || '')), Date.now());
  if (!session) return fail(res, 401, 'NOT_LOGGED_IN', 'Please log in');
  res.json({ accessToken: createToken(session) });
});
module.exports = router;
