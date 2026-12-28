// FR-12: rate the driver once, after a completed trip.
const router = require('express').Router();
const crypto = require('crypto');
const db = require('../../database/db');
const { requireRole } = require('../middleware/auth');
const { fail } = require('../errors');

router.post('/trips/:id/rating', requireRole('PASSENGER'), (req, res) => {
  const { score, feedback } = req.body || {};
  if (!Number.isInteger(score) || score < 1 || score > 5) return fail(res, 400, 'VALIDATION', 'Score must be from 1 to 5');
  const trip = db.prepare(`SELECT t.* FROM trips t JOIN ride_requests r ON r.request_id = t.request_id
    WHERE t.trip_id = ? AND r.user_id = ?`).get(req.params.id, req.user.user_id);
  if (!trip) return fail(res, 404, 'NOT_FOUND', 'Trip not found');
  if (trip.status !== 'COMPLETED') return fail(res, 409, 'CONFLICT', 'The trip is not completed yet');
  if (db.prepare('SELECT 1 FROM ratings WHERE trip_id = ?').get(trip.trip_id))
    return fail(res, 409, 'CONFLICT', 'You already rated this trip');

  const id = crypto.randomUUID();
  db.prepare('INSERT INTO ratings (rating_id, trip_id, score, feedback) VALUES (?,?,?,?)')
    .run(id, trip.trip_id, score, feedback ? String(feedback) : null);
  db.prepare(`UPDATE drivers SET avg_rating = (SELECT AVG(x.score) FROM ratings x JOIN trips t ON t.trip_id = x.trip_id
    WHERE t.driver_id = drivers.driver_id) WHERE driver_id = ?`).run(trip.driver_id);
  res.status(201).json({ ratingId: id });
});
module.exports = router;
