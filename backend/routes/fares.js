// FR-02: a visitor can see an indicative fare without an account.
const router = require('express').Router();
const { estimate } = require('../services/pricing');
const { fail } = require('../errors');

router.post('/fares/estimate', (req, res) => {
  const { pickup, destination, vehicleType } = req.body || {};
  const result = estimate(pickup, destination, vehicleType);
  if (result.error) return fail(res, 400, 'VALIDATION', result.error);
  res.json(result);
});
module.exports = router;
