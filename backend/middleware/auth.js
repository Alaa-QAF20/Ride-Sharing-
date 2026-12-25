const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('../../database/db');
const { fail } = require('../errors');

// Set JWT_SECRET in production. Without it a random secret is used until restart.
const SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');

function createToken(user) {
  return jwt.sign({ id: user.user_id }, SECRET, { expiresIn: '60m' });
}

// Usage: router.get('/trips', requireRole('PASSENGER', 'DRIVER'), handler)
function requireRole(...roles) {
  return (req, res, next) => {
    const token = (req.headers.authorization || '').replace('Bearer ', '');
    let data;
    try { data = jwt.verify(token, SECRET); }
    catch { return fail(res, 401, 'NOT_LOGGED_IN', 'Please log in'); }

    const user = db.prepare('SELECT user_id, name, role, status FROM users WHERE user_id = ?').get(data.id);
    if (!user || user.status !== 'ACTIVE') return fail(res, 401, 'NOT_LOGGED_IN', 'Account is not active');
    if (!roles.includes(user.role)) return fail(res, 403, 'WRONG_ROLE', 'You are not allowed to do this');
    req.user = user;
    next();
  };
}
module.exports = { createToken, requireRole };
