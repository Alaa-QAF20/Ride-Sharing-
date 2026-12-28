// FR-19: administrator approves or rejects drivers and their vehicles.
const router = require('express').Router();
const db = require('../../database/db');
const { requireRole } = require('../middleware/auth');
const { fail } = require('../errors');

router.get('/admin/driver-applications', requireRole('ADMIN'), (req, res) => {
  const drivers = db.prepare(`
    SELECT d.driver_id, d.approval_status, u.name, u.phone, v.model, v.plate_number, v.vehicle_type
    FROM drivers d JOIN users u ON u.user_id = d.driver_id LEFT JOIN vehicles v ON v.driver_id = d.driver_id
    ORDER BY d.approval_status = 'PENDING' DESC, u.name`).all();
  const docs = db.prepare('SELECT type, file_url AS fileUrl FROM driver_documents WHERE driver_id = ?');
  res.json(drivers.map(d => ({
    applicationId: d.driver_id, status: d.approval_status,
    driver: { name: d.name, phone: d.phone },
    vehicle: d.model ? { type: d.vehicle_type, model: d.model, plate: d.plate_number } : null,
    documents: docs.all(d.driver_id)
  })));
});

router.put('/admin/driver-applications/:id', requireRole('ADMIN'), (req, res) => {
  const { decision } = req.body || {};
  if (!['APPROVE', 'REJECT'].includes(decision)) return fail(res, 400, 'VALIDATION', 'Decision must be APPROVE or REJECT');
  const id = req.params.id;
  if (!db.prepare('SELECT 1 FROM drivers WHERE driver_id = ?').get(id)) return fail(res, 404, 'NOT_FOUND', 'Driver not found');
  const hasFiles = db.prepare(`SELECT 1 FROM vehicles v WHERE v.driver_id = ?
    AND EXISTS (SELECT 1 FROM driver_documents x WHERE x.driver_id = v.driver_id)`).get(id);
  if (decision === 'APPROVE' && !hasFiles) return fail(res, 409, 'CONFLICT', 'Driver has not submitted a vehicle and documents');

  const status = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
  db.prepare("UPDATE drivers SET approval_status = ?, availability = 'UNAVAILABLE' WHERE driver_id = ?").run(status, id);
  db.prepare('UPDATE vehicles SET approval_status = ? WHERE driver_id = ?').run(status, id);
  db.prepare('UPDATE driver_documents SET status = ? WHERE driver_id = ?').run(status, id);
  res.json({ applicationId: id, status });
});
module.exports = router;
