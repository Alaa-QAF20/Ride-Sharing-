// First data: vehicle types and demo accounts (password of all: GoRide123).
const bcrypt = require('bcryptjs');

module.exports = function seed(db) {
  if (db.prepare('SELECT 1 FROM vehicle_types').get()) return; // already seeded

  const type = db.prepare('INSERT INTO vehicle_types VALUES (?,?,?,?,?)');
  type.run('ECONOMY', 5, 2, 0.2, 4);
  type.run('COMFORT', 8, 3, 0.3, 4);
  type.run('VAN', 12, 4, 0.4, 7);

  const password = bcrypt.hashSync('GoRide123', 10);
  const user = db.prepare('INSERT INTO users (user_id, name, email, phone, password_hash, role) VALUES (?,?,?,?,?,?)');
  user.run('u-admin', 'Demo Admin', 'admin@goride.test', '0590000001', password, 'ADMIN');
  user.run('u-pass', 'Demo Passenger', 'passenger@goride.test', '0590000002', password, 'PASSENGER');
  user.run('u-driver', 'Demo Driver', 'driver@goride.test', '0590000003', password, 'DRIVER');

  db.prepare("INSERT INTO drivers (driver_id, availability, approval_status) VALUES ('u-driver','AVAILABLE','APPROVED')").run();
  db.prepare(`INSERT INTO vehicles VALUES ('v-1','u-driver','ECONOMY','1-2345-A','Skoda Octavia','APPROVED')`).run();
  db.prepare(`INSERT INTO driver_documents VALUES ('d-1','u-driver','LICENSE','https://example.com/license.pdf','APPROVED')`).run();
};
