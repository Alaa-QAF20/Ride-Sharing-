// Finds the nearest suitable driver. Used now for the arrival time (FR-06).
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
module.exports = { nearestDriver };
