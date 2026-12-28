// FR-09: a passenger can cancel until the trip starts.
const router = require('express').Router();
const db = require('../../database/db');
const { requireRole } = require('../middleware/auth');
const { fail } = require('../errors');

router.post('/ride-requests/:id/cancel', requireRole('PASSENGER'), (req, res) => {
  const r = db.prepare(`
    SELECT r.request_id, r.status, t.status AS trip_status, t.driver_id
    FROM ride_requests r LEFT JOIN trips t ON t.request_id = r.request_id
    WHERE r.request_id = ? AND r.user_id = ?`).get(req.params.id, req.user.user_id);
  if (!r) return fail(res, 404, 'NOT_FOUND', 'Request not found');
  if (['CANCELLED', 'UNMATCHED'].includes(r.status) || ['IN_PROGRESS', 'COMPLETED'].includes(r.trip_status))
    return fail(res, 409, 'CONFLICT', 'This ride can no longer be cancelled');

  db.prepare("UPDATE ride_requests SET status = 'CANCELLED' WHERE request_id = ?").run(r.request_id);
  db.prepare("UPDATE driver_offers SET status = 'EXPIRED' WHERE request_id = ? AND status = 'OFFERED'").run(r.request_id);
  if (r.driver_id) db.prepare("UPDATE drivers SET availability = 'AVAILABLE' WHERE driver_id = ?").run(r.driver_id);
  res.json({ requestId: r.request_id, status: 'CANCELLED' });
});
module.exports = router;
