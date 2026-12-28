const test = require('node:test');
const assert = require('node:assert');
const { start, HEBRON, BETHLEHEM } = require('./helper');

test('a full ride, from the request to the report', async t => {
  const s = await start();
  t.after(s.stop);
  const passenger = await s.login('passenger'), driver = await s.login('driver'), admin = await s.login('admin');
  const ride = { pickup: HEBRON, destination: BETHLEHEM, vehicleType: 'ECONOMY' };

  // Visitor: vehicle options and fare without an account
  assert.equal((await s.call('GET', '/vehicle-types')).body.length, 3);
  const price = (await s.call('POST', '/fares/estimate', ride)).body;
  assert.ok(price.estimatedFare > 5 && price.etaMinutes >= 1);

  // Request, one active ride only, accept
  const request = (await s.call('POST', '/ride-requests', ride, passenger)).body;
  assert.equal(request.status, 'DRIVER_OFFERED');
  assert.equal((await s.call('POST', '/ride-requests', ride, passenger)).status, 409);
  const [offer] = (await s.call('GET', '/drivers/me/offers', null, driver)).body;
  const { tripId } = (await s.call('POST', `/offers/${offer.offerId}/respond`, { decision: 'ACCEPT' }, driver)).body;

  // Payment is refused before the trip is completed
  assert.equal((await s.call('POST', `/trips/${tripId}/payments`, { method: 'CASH' }, passenger)).status, 409);
  for (const status of ['DRIVER_ARRIVED', 'IN_PROGRESS', 'COMPLETED'])
    assert.equal((await s.call('PUT', `/trips/${tripId}/status`, { status }, driver)).status, 200);
  const track = (await s.call('GET', `/trips/${tripId}/tracking`, null, passenger)).body;
  assert.equal(track.status, 'COMPLETED');
  assert.deepEqual(track.driverLocation, BETHLEHEM);

  // A declined card keeps the trip unpaid, then a good card pays it
  const pay = cardToken => s.call('POST', `/trips/${tripId}/payments`, { method: 'CARD', cardToken }, passenger);
  assert.equal((await pay('tok_fail')).body.status, 'FAILED');
  assert.equal((await pay('tok_ok')).body.status, 'PAID');
  assert.equal((await pay('tok_ok')).status, 409);
  assert.equal((await s.call('GET', `/trips/${tripId}/receipt`, null, passenger)).body.amount, price.estimatedFare);

  // Rate once, earnings, complaint, reports
  assert.equal((await s.call('POST', `/trips/${tripId}/rating`, { score: 5 }, passenger)).status, 201);
  assert.equal((await s.call('POST', `/trips/${tripId}/rating`, { score: 1 }, passenger)).status, 409);
  assert.equal((await s.call('GET', '/drivers/me/earnings', null, driver)).body.total, price.estimatedFare);
  const { complaintId } = (await s.call('POST', '/complaints', { tripId, description: 'Late' }, passenger)).body;
  assert.equal((await s.call('PUT', `/admin/complaints/${complaintId}`, { status: 'RESOLVED', resolutionNote: 'Done' }, admin)).status, 200);
  assert.equal((await s.call('GET', '/admin/trips?status=COMPLETED', null, admin)).body.length, 1);
  assert.equal((await s.call('GET', '/admin/payments', null, admin)).body.length, 2);
  for (const type of ['trips', 'payments', 'complaints'])
    assert.ok((await s.call('GET', `/admin/reports?type=${type}`, null, admin)).body.rows.length > 0);

  // Reject: no other driver, so the ride is unmatched
  const second = (await s.call('POST', '/ride-requests', ride, passenger)).body;
  const [offer2] = (await s.call('GET', '/drivers/me/offers', null, driver)).body;
  await s.call('POST', `/offers/${offer2.offerId}/respond`, { decision: 'REJECT' }, driver);
  assert.equal((await s.call('GET', `/ride-requests/${second.requestId}`, null, passenger)).body.status, 'UNMATCHED');

  // Cancel after a driver accepted: the driver is free again
  const third = (await s.call('POST', '/ride-requests', ride, passenger)).body;
  const [offer3] = (await s.call('GET', '/drivers/me/offers', null, driver)).body;
  await s.call('POST', `/offers/${offer3.offerId}/respond`, { decision: 'ACCEPT' }, driver);
  assert.equal((await s.call('POST', `/ride-requests/${third.requestId}/cancel`, null, passenger)).body.status, 'CANCELLED');
  assert.equal((await s.call('GET', '/drivers/me', null, driver)).body.availability, 'AVAILABLE');
});

test('a new driver works only after approval', async t => {
  const s = await start();
  t.after(s.stop);
  const admin = await s.login('admin');
  const account = { name: 'New', email: 'new@goride.test', phone: '059', password: 'GoRide123', role: 'DRIVER' };
  const { userId } = (await s.call('POST', '/auth/register', account)).body;
  const driver = await s.login('new');
  const available = () => s.call('PUT', '/drivers/me/availability', { availability: 'AVAILABLE' }, driver);
  const approve = () => s.call('PUT', `/admin/driver-applications/${userId}`, { decision: 'APPROVE' }, admin);
  assert.equal((await available()).status, 409);
  assert.equal((await approve()).status, 409); // no car and documents yet
  await s.call('PUT', '/drivers/me/vehicle', { vehicleType: 'VAN', plateNumber: '1', model: 'Van' }, driver);
  await s.call('POST', '/drivers/documents', { type: 'LICENSE', fileUrl: 'https://example.com/a.pdf' }, driver);
  assert.equal((await approve()).status, 200);
  assert.equal((await available()).status, 200);
});
