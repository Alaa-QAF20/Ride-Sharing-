const AppError = require('../errors/AppError');

const PLACES = Object.freeze({
  Hebron: Object.freeze({ lat: 31.5326, lng: 35.0998 }),
  Halhul: Object.freeze({ lat: 31.5803, lng: 35.1 }),
  Dura: Object.freeze({ lat: 31.507, lng: 35.029 }),
  Yatta: Object.freeze({ lat: 31.448, lng: 35.09 }),
  Bethlehem: Object.freeze({ lat: 31.7054, lng: 35.2024 }),
  Ramallah: Object.freeze({ lat: 31.9038, lng: 35.2034 }),
  Nablus: Object.freeze({ lat: 32.2211, lng: 35.2544 }),
});

function isPoint(point) {
  return Boolean(
    point
    && Number.isFinite(point.lat)
    && Number.isFinite(point.lng)
    && Math.abs(point.lat) <= 90
    && Math.abs(point.lng) <= 180,
  );
}

function route(start, destination) {
  if (!isPoint(start) || !isPoint(destination)) {
    throw new AppError(400, 'Route coordinates must be valid latitude/longitude points.');
  }

  const toRadians = (degrees) => degrees * Math.PI / 180;
  const latitudeDelta = toRadians(destination.lat - start.lat);
  const longitudeDelta = toRadians(destination.lng - start.lng);
  const haversine = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(toRadians(start.lat))
      * Math.cos(toRadians(destination.lat))
      * Math.sin(longitudeDelta / 2) ** 2;
  const straightLineKm = 2 * 6371 * Math.asin(Math.sqrt(Math.min(1, haversine)));
  const km = straightLineKm * 1.3;

  return { km, minutes: km / 40 * 60 };
}

module.exports = { PLACES, isPoint, route };
