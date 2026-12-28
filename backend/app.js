const express = require('express');
const fs = require('fs');
const path = require('path');
const { fail } = require('./errors');

const app = express();
app.use(express.json({ limit: '50kb' }));
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// Load every file in backend/routes, so a new feature is just a new file.
const routesDir = path.join(__dirname, 'routes');
for (const file of fs.readdirSync(routesDir).filter(f => f.endsWith('.js'))) {
  app.use('/api/v1', require(path.join(routesDir, file)));
}

app.use('/api', (req, res) => fail(res, 404, 'NOT_FOUND', 'Endpoint not found'));
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return fail(res, 400, 'VALIDATION', 'Invalid JSON');
  console.error(err);
  fail(res, 500, 'SERVER_ERROR', 'Something went wrong');
});
module.exports = app;
