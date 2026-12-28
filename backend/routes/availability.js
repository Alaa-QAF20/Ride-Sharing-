// FR-14: an approved driver sets his availability.
const router = require('express').Router();
const db = require('../../database/db');
const { requireRole } = require('../middleware/auth');
const { fail } = require('../errors');

router.get('/drivers/me', requireRole('DRIVER'), (req, res) => {
  res.json(db.prepare(`SELECT availability, approval_status AS approvalStatus, avg_rating AS avgRating
    FROM drivers WHERE driver_id = ?`).get(req.user.user_id));
});

router.put('/drivers/me/availability', requireRole('DRIVER'), (req, res) => {
  const { availability } = req.body || {};
  const me = req.user.user_id;
  if (!['AVAILABLE', 'UNAVAILABLE'].includes(availability)) return fail(res, 400, 'VALIDATION', 'Invalid availability');
  const driver = db.prepare('SELECT approval_status FROM drivers WHERE driver_id = ?').get(me);
  if (driver.approval_status !== 'APPROVED') return fail(res, 409, 'CONFLICT', 'Your account is not approved yet');
  const busy = db.prepare(`SELECT 1 FROM trips t JOIN ride_requests r ON r.request_id = t.request_id
    WHERE t.driver_id = ? AND t.status <> 'COMPLETED' AND r.status = 'MATCHED'`).get(me);
  if (busy) return fail(res, 409, 'CONFLICT', 'Finish your current trip first');
  db.prepare('UPDATE drivers SET availability = ? WHERE driver_id = ?').run(availability, me);
  res.json({ availability });
});
module.exports = router;
