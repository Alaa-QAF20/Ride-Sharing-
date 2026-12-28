// FR-07: request a ride and follow the matching.
const router = require('express').Router();
const crypto = require('crypto');
const db = require('../../database/db');
const { requireRole } = require('../middleware/auth');
const { estimate } = require('../services/pricing');
const { offerToNextDriver } = require('../services/matching');
const { fail } = require('../errors');

router.post('/ride-requests', requireRole('PASSENGER'), (req, res) => {
  const { pickup, destination, vehicleType } = req.body || {};
  const price = estimate(pickup, destination, vehicleType);
  if (price.error) return fail(res, 400, 'VALIDATION', price.error);

  const active = db.prepare(`
    SELECT 1 FROM ride_requests r LEFT JOIN trips t ON t.request_id = r.request_id
    WHERE r.user_id = ? AND (r.status IN ('REQUESTED','SEARCHING','DRIVER_OFFERED')
      OR (r.status = 'MATCHED' AND t.status <> 'COMPLETED'))`).get(req.user.user_id);
  if (active) return fail(res, 409, 'CONFLICT', 'You already have an active ride');

  const id = crypto.randomUUID();
  db.prepare(`INSERT INTO ride_requests (request_id, user_id, pickup_lat, pickup_lng, destination_lat, destination_lng,
              vehicle_type, estimated_fare, estimated_eta) VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(id, req.user.user_id, pickup.lat, pickup.lng, destination.lat, destination.lng, vehicleType,
      price.estimatedFare, price.etaMinutes);
  const status = offerToNextDriver(id);
  res.status(201).json({ requestId: id, status, estimatedFare: price.estimatedFare });
});

router.get('/ride-requests/:id', requireRole('PASSENGER'), (req, res) => {
  const request = db.prepare(`
    SELECT r.request_id, r.status, t.trip_id, u.name FROM ride_requests r
    LEFT JOIN trips t ON t.request_id = r.request_id
    LEFT JOIN users u ON u.user_id = t.driver_id
    WHERE r.request_id = ? AND r.user_id = ?`).get(req.params.id, req.user.user_id);
  if (!request) return fail(res, 404, 'NOT_FOUND', 'Request not found');
  res.json({
    requestId: request.request_id,
    status: request.status,
    tripId: request.trip_id,
    driver: request.name,
  });
});

module.exports = router;
