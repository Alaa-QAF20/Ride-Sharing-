require('dotenv').config();
const pool = require('./config/database');
const createApp = require('./app');
const { createAuthService } = require('./services/authService');

const port = Number(process.env.PORT || 3000);
const app = createApp(createAuthService(pool));

pool.query('SELECT 1')
  .then(() => {
    app.listen(port, () => {
      console.log(`GoRide API listening on port ${port}`);
    });
  })
  .catch((error) => {
    console.error('Unable to connect to the database:', error.message);
    process.exitCode = 1;
  });
