// FR-01: vehicle options, open to visitors.
const router = require('express').Router();
const db = require('../../database/db');

router.get('/vehicle-types', (req, res) => {
  res.json(db.prepare('SELECT type, base_fare AS baseFare, seats FROM vehicle_types ORDER BY base_fare').all());
});
module.exports = router;
