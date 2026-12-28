// Shared by all pages: menu, API calls and messages.
const PAGES = {
  VISITOR: [['index.html', 'Vehicles'], ['fare.html', 'Fare'], ['login.html', 'Log in'], ['register.html', 'Register']],
  PASSENGER: [['request.html', 'Book a ride'], ['history.html', 'My trips'], ['complaint.html', 'Complaint']],
  DRIVER: [['availability.html', 'Availability'], ['offers.html', 'Offers'], ['driver-trip.html', 'Current trip'],
    ['earnings.html', 'Earnings'], ['documents.html', 'Documents'], ['complaint.html', 'Complaint']],
  ADMIN: [['admin-drivers.html', 'Drivers'], ['admin-monitor.html', 'Trips and payments'],
    ['admin-complaints.html', 'Complaints'], ['admin-reports.html', 'Reports']]
};
const role = localStorage.getItem('role') || 'VISITOR';
const here = location.pathname.split('/').pop() || 'index.html';
document.body.insertAdjacentHTML('afterbegin', `<nav><b>GoRide</b>${PAGES[role].map(([url, name]) =>
  `<a href="${url}" class="${url === here ? 'here' : ''}">${name}</a>`).join('')}
  ${role === 'VISITOR' ? '' : '<button onclick="logout()">Log out</button>'}</nav>`);

function logout() { localStorage.clear(); location.href = 'login.html'; }

// Text from users must pass through esc() before it goes into HTML.
function esc(text) {
  return String(text ?? '-').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
}
function say(text, isError = false) {
  const box = document.getElementById('message');
  box.textContent = text;
  box.className = isError ? 'error' : '';
}
async function api(method, url, body) {
  const res = await fetch('/api/v1' + url, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('token') },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  if (!res.ok) {
    if (data.error.code === 'NOT_LOGGED_IN') logout();
    throw new Error(data.error.message);
  }
  return data;
}
// Runs an action and shows its error, if any.
async function run(action) {
  try { await action(); } catch (e) { say(e.message, true); }
}
function table(headers, rows, empty = 'Nothing to show yet.') {
  if (!rows.length) return `<p>${empty}</p>`;
  return `<div class="scroll"><table><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr>
    ${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`;
}
const words = s => esc(s).replaceAll('_', ' ').toLowerCase();
const money = n => n == null ? '-' : n.toFixed(2) + ' ILS';

// Places come from the map adapter.
let places = [];
async function loadPlaces(...selects) {
  places = await api('GET', '/places');
  for (const s of selects) s.innerHTML = '<option value="">Choose...</option>' + places.map((p, i) => `<option value="${i}">${esc(p.name)}</option>`).join('');
}
const placePoint = select => select.value === '' ? null : { lat: places[select.value].lat, lng: places[select.value].lng };
const placeName = p => esc(places.find(x => x.lat === p.lat && x.lng === p.lng)?.name || `${p.lat.toFixed(3)}, ${p.lng.toFixed(3)}`);
async function loadVehicleTypes(select) {
  const types = await api('GET', '/vehicle-types');
  select.innerHTML = types.map(t => `<option value="${t.type}">${words(t.type)} (${t.seats} seats)</option>`).join('');
}
