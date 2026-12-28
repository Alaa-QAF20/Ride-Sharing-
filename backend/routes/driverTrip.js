// FR-16 and FR-17: the driver sees his current trip and updates its status.
const router = require('express').Router();
const db = require('../../database/db');
const { requireRole } = require('../middleware/auth');
const { canMove, NEXT } = require('../services/tripStatus');
const { fail } = require('../errors');

const TRIP = `SELECT t.*, r.pickup_lat, r.pickup_lng, r.destination_lat, r.destination_lng, r.estimated_fare,
  r.status AS request_status, u.name, u.phone
  FROM trips t JOIN ride_requests r ON r.request_id = t.request_id JOIN users u ON u.user_id = r.user_id`;

router.get('/drivers/me/trip', requireRole('DRIVER'), (req, res) => {
  const t = db.prepare(`${TRIP} WHERE t.driver_id = ? AND t.status <> 'COMPLETED' AND r.status = 'MATCHED'`).get(req.user.user_id);
  if (!t) return res.json(null);
  res.json({
    tripId: t.trip_id, status: t.status, nextStatus: NEXT[t.status],
    pickup: { lat: t.pickup_lat, lng: t.pickup_lng }, destination: { lat: t.destination_lat, lng: t.destination_lng },
    passenger: { name: t.name, phone: t.phone }, estimatedFare: t.estimated_fare
  });
});

router.put('/trips/:id/status', requireRole('DRIVER'), (req, res) => {
  const { status } = req.body || {};
  const me = req.user.user_id;
  const t = db.prepare(`${TRIP} WHERE t.trip_id = ? AND t.driver_id = ?`).get(req.params.id, me);
  if (!t) return fail(res, 404, 'NOT_FOUND', 'Trip not found');
  if (t.request_status === 'CANCELLED' || !canMove(t.status, status))
    return fail(res, 409, 'CONFLICT', 'This status change is not allowed');

  db.prepare('UPDATE trips SET status = ? WHERE trip_id = ?').run(status, t.trip_id);
  const moveDriver = db.prepare('UPDATE drivers SET current_lat = ?, current_lng = ? WHERE driver_id = ?');
  if (status === 'DRIVER_ARRIVED') moveDriver.run(t.pickup_lat, t.pickup_lng, me);
  if (status === 'IN_PROGRESS') db.prepare('UPDATE trips SET started_at = CURRENT_TIMESTAMP WHERE trip_id = ?').run(t.trip_id);
  if (status === 'COMPLETED') {
    // The route does not change during the trip, so the final fare is the estimated fare.
    db.prepare('UPDATE trips SET completed_at = CURRENT_TIMESTAMP, final_fare = ? WHERE trip_id = ?').run(t.estimated_fare, t.trip_id);
    moveDriver.run(t.destination_lat, t.destination_lng, me);
    db.prepare("UPDATE drivers SET availability = 'AVAILABLE' WHERE driver_id = ?").run(me);
  }
  res.json({ tripId: t.trip_id, status });
});
module.exports = router;
