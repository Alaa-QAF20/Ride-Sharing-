// FR-07: offer the ride to the nearest suitable driver, then to the next one if rejected.
const crypto = require('crypto');
const db = require('../../database/db');
const { route } = require('../adapters/mapAdapter');

// Suitable = approved, available, right vehicle type, no open offer, not offered this ride before.
function nearestDriver(pickup, vehicleType, requestId = '') {
  const drivers = db.prepare(`
    SELECT d.driver_id, d.current_lat AS lat, d.current_lng AS lng
    FROM drivers d JOIN vehicles v ON v.driver_id = d.driver_id JOIN users u ON u.user_id = d.driver_id
    WHERE d.approval_status = 'APPROVED' AND v.approval_status = 'APPROVED' AND u.status = 'ACTIVE'
      AND d.availability = 'AVAILABLE' AND v.vehicle_type = ?
      AND NOT EXISTS (SELECT 1 FROM driver_offers o WHERE o.driver_id = d.driver_id
                      AND (o.status = 'OFFERED' OR o.request_id = ?))`).all(String(vehicleType), requestId);
  return drivers
    .map(d => ({ id: d.driver_id, location: { lat: d.lat, lng: d.lng }, km: route(d, pickup).km }))
    .sort((a, b) => a.km - b.km)[0];
}

function offerToNextDriver(requestId) {
  const setStatus = db.prepare('UPDATE ride_requests SET status = ? WHERE request_id = ?');
  setStatus.run('SEARCHING', requestId);
  const request = db.prepare('SELECT * FROM ride_requests WHERE request_id = ?').get(requestId);
  const driver = nearestDriver(
    { lat: request.pickup_lat, lng: request.pickup_lng },
    request.vehicle_type,
    requestId,
  );
  const status = driver ? 'DRIVER_OFFERED' : 'UNMATCHED';
  if (driver) {
    db.prepare('INSERT INTO driver_offers (offer_id, request_id, driver_id) VALUES (?,?,?)')
      .run(crypto.randomUUID(), requestId, driver.id);
  }
  setStatus.run(status, requestId);
  return status;
}

module.exports = { nearestDriver, offerToNextDriver };
