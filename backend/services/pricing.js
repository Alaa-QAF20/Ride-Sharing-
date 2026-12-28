// FR-06, Strategy pattern: every vehicle type has its own prices in vehicle_types.
const db = require('../../database/db');
const map = require('../adapters/mapAdapter');
const { nearestDriver } = require('./matching');

// fare = base + km x price per km + minutes x price per minute
function calculateFare(prices, km, minutes) {
  return Math.round((prices.base_fare + km * prices.per_km + minutes * prices.per_minute) * 100) / 100;
}

function estimate(pickup, destination, vehicleType) {
  if (!map.isPoint(pickup) || !map.isPoint(destination)) return { error: 'Pickup and destination are required' };
  if (pickup.lat === destination.lat && pickup.lng === destination.lng) return { error: 'Pickup and destination must be different' };
  const prices = db.prepare('SELECT * FROM vehicle_types WHERE type = ?').get(String(vehicleType));
  if (!prices) return { error: 'Choose a valid vehicle type' };

  const trip = map.route(pickup, destination);
  const driver = nearestDriver(pickup, vehicleType);
  return {
    estimatedFare: calculateFare(prices, trip.km, trip.minutes),
    // null means that no driver is available now
    etaMinutes: driver ? Math.max(1, Math.round(map.route(driver.location, pickup).minutes)) : null
  };
}
module.exports = { calculateFare, estimate };
