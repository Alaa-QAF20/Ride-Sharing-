// FR-22: trip, payment and complaint reports, grouped by status.
const router = require('express').Router();
const db = require('../../database/db');
const { requireRole } = require('../middleware/auth');
const { fail } = require('../errors');

const QUERIES = {
  trips: `SELECT status, COUNT(*) AS count, COALESCE(SUM(final_fare), 0) AS total FROM trips
          WHERE date(created_at) BETWEEN ? AND ? GROUP BY status`,
  payments: `SELECT method || ' ' || status AS status, COUNT(*) AS count, SUM(amount) AS total FROM payments
          WHERE date(created_at) BETWEEN ? AND ? GROUP BY method, status`,
  complaints: `SELECT status, COUNT(*) AS count FROM complaints
          WHERE date(created_at) BETWEEN ? AND ? GROUP BY status`
};

router.get('/admin/reports', requireRole('ADMIN'), (req, res) => {
  const { type, from = '2000-01-01', to = '2999-12-31' } = req.query;
  if (!Object.hasOwn(QUERIES, String(type))) return fail(res, 400, 'VALIDATION', 'Type must be trips, payments or complaints');
  res.json({ type, rows: db.prepare(QUERIES[type]).all(String(from), String(to)) });
});
module.exports = router;
