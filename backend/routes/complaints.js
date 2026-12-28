// FR-21: complaints are submitted by users and resolved by an administrator.
const router = require('express').Router();
const crypto = require('crypto');
const db = require('../../database/db');
const { requireRole } = require('../middleware/auth');
const { fail } = require('../errors');

router.post('/complaints', requireRole('PASSENGER', 'DRIVER'), (req, res) => {
  const { tripId, description } = req.body || {};
  const text = String(description || '').trim();
  const trip = db.prepare(`
    SELECT 1 FROM trips t JOIN ride_requests r ON r.request_id = t.request_id
    WHERE t.trip_id = ? AND (r.user_id = ? OR t.driver_id = ?)`).get(String(tripId), req.user.user_id, req.user.user_id);
  if (!trip) return fail(res, 404, 'NOT_FOUND', 'Trip not found');
  if (!text) return fail(res, 400, 'VALIDATION', 'Description is required');
  const id = crypto.randomUUID();
  db.prepare('INSERT INTO complaints (complaint_id, trip_id, user_id, description) VALUES (?,?,?,?)')
    .run(id, tripId, req.user.user_id, text);
  res.status(201).json({ complaintId: id, status: 'OPEN' });
});

router.get('/admin/complaints', requireRole('ADMIN'), (req, res) => {
  res.json(db.prepare(`
    SELECT c.complaint_id AS complaintId, c.description, c.status, c.resolution_note AS resolutionNote,
           c.created_at AS createdAt, u.name AS submittedBy
    FROM complaints c JOIN users u ON u.user_id = c.user_id ORDER BY c.created_at DESC`).all());
});

router.put('/admin/complaints/:id', requireRole('ADMIN'), (req, res) => {
  const { status, resolutionNote } = req.body || {};
  if (!['UNDER_REVIEW', 'RESOLVED'].includes(status)) return fail(res, 400, 'VALIDATION', 'Invalid status');
  if (status === 'RESOLVED' && !resolutionNote) return fail(res, 400, 'VALIDATION', 'A resolution note is required');
  const done = db.prepare('UPDATE complaints SET status = ?, resolution_note = ? WHERE complaint_id = ?')
    .run(status, resolutionNote ? String(resolutionNote) : null, req.params.id);
  if (!done.changes) return fail(res, 404, 'NOT_FOUND', 'Complaint not found');
  res.json({ complaintId: req.params.id, status });
});
module.exports = router;
