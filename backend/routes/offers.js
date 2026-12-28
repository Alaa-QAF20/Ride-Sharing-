// FR-15: a driver accepts or rejects an offered ride.
const router = require('express').Router();
const crypto = require('crypto');
const db = require('../../database/db');
const { requireRole } = require('../middleware/auth');
const { offerToNextDriver } = require('../services/matching');
const { fail } = require('../errors');

router.get('/drivers/me/offers', requireRole('DRIVER'), (req, res) => {
  const rows = db.prepare(`
    SELECT o.offer_id, r.* FROM driver_offers o JOIN ride_requests r ON r.request_id = o.request_id
    WHERE o.driver_id = ? AND o.status = 'OFFERED' AND r.status = 'DRIVER_OFFERED'`).all(req.user.user_id);
  res.json(rows.map(r => ({
    offerId: r.offer_id,
    pickup: { lat: r.pickup_lat, lng: r.pickup_lng },
    destination: { lat: r.destination_lat, lng: r.destination_lng },
    estimatedFare: r.estimated_fare
  })));
});

router.post('/offers/:id/respond', requireRole('DRIVER'), (req, res) => {
  const { decision } = req.body || {};
  if (!['ACCEPT', 'REJECT'].includes(decision)) return fail(res, 400, 'VALIDATION', 'Decision must be ACCEPT or REJECT');
  const me = req.user.user_id;
  const offer = db.prepare(`
    SELECT o.*, r.status AS request_status FROM driver_offers o JOIN ride_requests r ON r.request_id = o.request_id
    WHERE o.offer_id = ? AND o.driver_id = ?`).get(req.params.id, me);
  if (!offer) return fail(res, 404, 'NOT_FOUND', 'Offer not found');
  if (offer.status !== 'OFFERED' || offer.request_status !== 'DRIVER_OFFERED')
    return fail(res, 409, 'CONFLICT', 'This offer is no longer open');

  if (decision === 'REJECT') {
    db.prepare("UPDATE driver_offers SET status = 'REJECTED' WHERE offer_id = ?").run(offer.offer_id);
    offerToNextDriver(offer.request_id);
    return res.json({ offerId: offer.offer_id, status: 'REJECTED' });
  }
  const tripId = crypto.randomUUID();
  db.prepare("UPDATE driver_offers SET status = 'ACCEPTED' WHERE offer_id = ?").run(offer.offer_id);
  db.prepare("UPDATE ride_requests SET status = 'MATCHED' WHERE request_id = ?").run(offer.request_id);
  db.prepare('INSERT INTO trips (trip_id, request_id, driver_id) VALUES (?,?,?)').run(tripId, offer.request_id, me);
  db.prepare("UPDATE drivers SET availability = 'UNAVAILABLE' WHERE driver_id = ?").run(me);
  res.json({ offerId: offer.offer_id, status: 'ACCEPTED', tripId });
});
module.exports = router;
