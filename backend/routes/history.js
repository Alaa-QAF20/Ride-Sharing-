// FR-11: trip history and electronic receipt.
const router = require('express').Router();
const db = require('../../database/db');
const { requireRole } = require('../middleware/auth');
const { fail } = require('../errors');

router.get('/trips', requireRole('PASSENGER', 'DRIVER'), (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const me = req.user.user_id;
  res.json(db.prepare(`
    SELECT t.trip_id AS tripId, CASE r.status WHEN 'CANCELLED' THEN 'CANCELLED' ELSE t.status END AS status,
           t.final_fare AS finalFare, t.payment_status AS paymentStatus, t.created_at AS createdAt,
           r.vehicle_type AS vehicleType, x.score
    FROM trips t JOIN ride_requests r ON r.request_id = t.request_id LEFT JOIN ratings x ON x.trip_id = t.trip_id
    WHERE r.user_id = ? OR t.driver_id = ? ORDER BY t.created_at DESC LIMIT 20 OFFSET ?`).all(me, me, (page - 1) * 20));
});

router.get('/trips/:id/receipt', requireRole('PASSENGER'), (req, res) => {
  const receipt = db.prepare(`
    SELECT c.receipt_id AS receiptId, p.amount, p.method, c.issued_at AS issuedAt
    FROM receipts c JOIN payments p ON p.payment_id = c.payment_id JOIN trips t ON t.trip_id = p.trip_id
    JOIN ride_requests r ON r.request_id = t.request_id
    WHERE t.trip_id = ? AND r.user_id = ?`).get(req.params.id, req.user.user_id);
  if (!receipt) return fail(res, 404, 'NOT_FOUND', 'No receipt for this trip');
  res.json(receipt);
});
module.exports = router;
