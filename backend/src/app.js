const express = require('express');
const createAuthRoutes = require('./routes/authRoutes');
const createPlacesRoutes = require('./routes/placesRoutes');
const errorHandler = require('./middleware/errorHandler');

function createApp(authService) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));
  app.use('/api/v1/auth', createAuthRoutes(authService));
  app.use('/api/v1', createPlacesRoutes());
  app.use(errorHandler);
  return app;
}

module.exports = createApp;
