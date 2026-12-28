// FR-10: pay for a completed trip by cash or card.
const router = require('express').Router();
const crypto = require('crypto');
const db = require('../../database/db');
const { requireRole } = require('../middleware/auth');
const { charge } = require('../adapters/paymentAdapter');
const { fail } = require('../errors');

router.post('/trips/:id/payments', requireRole('PASSENGER'), (req, res) => {
  const { method, cardToken } = req.body || {};
  if (!['CASH', 'CARD'].includes(method)) return fail(res, 400, 'VALIDATION', 'Method must be CASH or CARD');
  const trip = db.prepare(`SELECT t.* FROM trips t JOIN ride_requests r ON r.request_id = t.request_id
    WHERE t.trip_id = ? AND r.user_id = ?`).get(req.params.id, req.user.user_id);
  if (!trip) return fail(res, 404, 'NOT_FOUND', 'Trip not found');
  if (trip.status !== 'COMPLETED') return fail(res, 409, 'CONFLICT', 'The trip is not completed yet');
  if (trip.payment_status === 'PAID') return fail(res, 409, 'CONFLICT', 'The trip is already paid');

  const result = method === 'CASH' ? { success: true, reference: null } : charge(cardToken, trip.final_fare);
  const paymentId = crypto.randomUUID();
  const status = result.success ? 'PAID' : 'FAILED';
  db.prepare('INSERT INTO payments (payment_id, trip_id, method, status, amount, provider_ref) VALUES (?,?,?,?,?,?)')
    .run(paymentId, trip.trip_id, method, status, trip.final_fare, result.reference);
  if (result.success) { // a failed payment keeps the trip unpaid
    db.prepare("UPDATE trips SET payment_status = 'PAID' WHERE trip_id = ?").run(trip.trip_id);
    db.prepare('INSERT INTO receipts (receipt_id, payment_id) VALUES (?,?)').run(crypto.randomUUID(), paymentId);
  }
  res.status(201).json({ paymentId, status });
});
module.exports = router;
