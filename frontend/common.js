// Shared by all pages: menu, API calls and messages.
const PAGES = {
  VISITOR: [['index.html', 'Vehicles'], ['login.html', 'Log in'], ['register.html', 'Register']],
  PASSENGER: [['index.html', 'Vehicles']],
  DRIVER: [['index.html', 'Vehicles']],
  ADMIN: [['index.html', 'Vehicles']]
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
