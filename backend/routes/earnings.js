// FR-18: completed trips and earnings of the driver.
const router = require('express').Router();
const db = require('../../database/db');
const { requireRole } = require('../middleware/auth');

router.get('/drivers/me/earnings', requireRole('DRIVER'), (req, res) => {
  const from = String(req.query.from || '2000-01-01');
  const to = String(req.query.to || '2999-12-31');
  const trips = db.prepare(`
    SELECT trip_id AS tripId, completed_at AS completedAt, final_fare AS finalFare, payment_status AS paymentStatus
    FROM trips WHERE driver_id = ? AND status = 'COMPLETED' AND date(completed_at) BETWEEN ? AND ?
    ORDER BY completed_at DESC`).all(req.user.user_id, from, to);
  // Only paid trips count as earnings.
  const total = trips.filter(t => t.paymentStatus === 'PAID').reduce((sum, t) => sum + t.finalFare, 0);
  res.json({ total: Math.round(total * 100) / 100, trips });
});
module.exports = router;
