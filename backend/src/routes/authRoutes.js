const express = require('express');
const createAuthController = require('../controllers/authController');

function createAuthRoutes(authService) {
  const router = express.Router();
  const controller = createAuthController(authService);

  router.post('/register', controller.register);
  router.post('/login', controller.login);
  router.post('/refresh', controller.refresh);

  return router;
}

module.exports = createAuthRoutes;
