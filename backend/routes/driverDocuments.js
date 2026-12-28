// FR-13: a driver submits his vehicle and documents for review.
const router = require('express').Router();
const crypto = require('crypto');
const db = require('../../database/db');
const { requireRole } = require('../middleware/auth');
const { fail } = require('../errors');

router.post('/drivers/documents', requireRole('DRIVER'), (req, res) => {
  const { type, fileUrl } = req.body || {};
  if (!['LICENSE', 'CAR_REGISTRATION'].includes(type) || !/^https?:\/\/\S+$/.test(fileUrl || ''))
    return fail(res, 400, 'VALIDATION', 'Document type and a valid link are required');
  const id = crypto.randomUUID();
  db.prepare('INSERT INTO driver_documents (document_id, driver_id, type, file_url) VALUES (?,?,?,?)')
    .run(id, req.user.user_id, type, fileUrl);
  res.status(201).json({ documentId: id, status: 'PENDING' });
});

router.put('/drivers/me/vehicle', requireRole('DRIVER'), (req, res) => {
  const { vehicleType, plateNumber, model } = req.body || {};
  const known = db.prepare('SELECT 1 FROM vehicle_types WHERE type = ?').get(String(vehicleType));
  if (!known || !plateNumber || !model) return fail(res, 400, 'VALIDATION', 'Vehicle type, plate and model are required');
  const me = req.user.user_id;
  // One vehicle per driver. A changed vehicle must be approved again.
  db.prepare('DELETE FROM vehicles WHERE driver_id = ?').run(me);
  db.prepare('INSERT INTO vehicles (vehicle_id, driver_id, vehicle_type, plate_number, model) VALUES (?,?,?,?,?)')
    .run(crypto.randomUUID(), me, vehicleType, String(plateNumber), String(model));
  db.prepare("UPDATE drivers SET approval_status = 'PENDING', availability = 'UNAVAILABLE' WHERE driver_id = ?").run(me);
  res.json({ vehicleType, status: 'PENDING' });
});
module.exports = router;
