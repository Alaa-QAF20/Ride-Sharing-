// FR-08: passenger tracks the driver; the driver sends his location.
const router = require('express').Router();
const db = require('../../database/db');
const { requireRole } = require('../middleware/auth');
const { isPoint } = require('../adapters/mapAdapter');
const { fail } = require('../errors');

router.get('/trips/:id/tracking', requireRole('PASSENGER'), (req, res) => {
  const trip = db.prepare(`
    SELECT t.status, r.status AS request_status, d.current_lat, d.current_lng, u.name AS driver_name,
           v.model, v.plate_number
    FROM trips t
    JOIN ride_requests r ON r.request_id = t.request_id
    JOIN drivers d ON d.driver_id = t.driver_id
    JOIN users u ON u.user_id = d.driver_id
    LEFT JOIN vehicles v ON v.driver_id = d.driver_id
    WHERE t.trip_id = ? AND r.user_id = ?`).get(req.params.id, req.user.user_id);
  if (!trip) return fail(res, 404, 'NOT_FOUND', 'Trip not found');
  res.json({
    status: trip.request_status === 'CANCELLED' ? 'CANCELLED' : trip.status,
    driverLocation: { lat: trip.current_lat, lng: trip.current_lng },
    driver: { name: trip.driver_name, car: trip.model, plate: trip.plate_number }
  });
});

router.put('/drivers/me/location', requireRole('DRIVER'), (req, res) => {
  if (!isPoint(req.body)) return fail(res, 400, 'VALIDATION', 'lat and lng are required');
  const { lat, lng } = req.body;
  db.prepare('UPDATE drivers SET current_lat = ?, current_lng = ? WHERE driver_id = ?').run(lat, lng, req.user.user_id);
  res.json({ lat, lng });
});
module.exports = router;
