const express = require('express');
const { PLACES } = require('../adapters/mapAdapter');

function createPlacesRoutes() {
  const router = express.Router();

  router.get('/places', (request, response) => {
    const places = Object.entries(PLACES)
      .map(([name, point]) => ({ name, ...point }));
    return response.json(places);
  });

  return router;
}

module.exports = createPlacesRoutes;
