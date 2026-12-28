// Opens the database, creates the tables and adds the first data.
// On the hosting: Turso (SQLite in the cloud). On your computer: a local file.
const fs = require('fs');
const path = require('path');

function open() {
  const { TURSO_DATABASE_URL, TURSO_AUTH_TOKEN, DB_FILE } = process.env;
  if (TURSO_DATABASE_URL) {
    const Database = require('libsql');
    return new Database(TURSO_DATABASE_URL, { authToken: TURSO_AUTH_TOKEN });
  }
  const { DatabaseSync } = require('node:sqlite');
  return new DatabaseSync(DB_FILE || path.join(__dirname, 'goride.db'));
}

const db = open();
db.exec('PRAGMA foreign_keys = ON');
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
require('./seed')(db);
module.exports = db;
