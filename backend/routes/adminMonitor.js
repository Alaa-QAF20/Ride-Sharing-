// FR-20: administrator monitors trips and payments.
const router = require('express').Router();
const db = require('../../database/db');
const { requireRole } = require('../middleware/auth');

const filters = (query) => [query.status, query.status, query.date, query.date]
  .map((value) => (value ? String(value) : null));

router.get('/admin/trips', requireRole('ADMIN'), (req, res) => {
  res.json(db.prepare(`
    SELECT t.trip_id AS tripId,
           CASE r.status WHEN 'CANCELLED' THEN 'CANCELLED' ELSE t.status END AS status,
           p.name AS passenger, d.name AS driver, t.final_fare AS finalFare,
           t.payment_status AS paymentStatus, t.created_at AS createdAt
    FROM trips t
    JOIN ride_requests r ON r.request_id = t.request_id
    JOIN users p ON p.user_id = r.user_id
    JOIN users d ON d.user_id = t.driver_id
    WHERE (? IS NULL OR
           CASE r.status WHEN 'CANCELLED' THEN 'CANCELLED' ELSE t.status END = ?)
      AND (? IS NULL OR date(t.created_at) = ?)
    ORDER BY t.created_at DESC`).all(...filters(req.query)));
});

router.get('/admin/payments', requireRole('ADMIN'), (req, res) => {
  res.json(db.prepare(`
    SELECT payment_id AS paymentId, trip_id AS tripId, method, status, amount,
           created_at AS createdAt
    FROM payments
    WHERE (? IS NULL OR status = ?) AND (? IS NULL OR date(created_at) = ?)
    ORDER BY created_at DESC`).all(...filters(req.query)));
});

module.exports = router;
