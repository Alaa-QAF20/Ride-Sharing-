// FR-24, Adapter pattern: the rest of the system only knows charge().
// It is a local simulation: no real card data and no real money.
const crypto = require('crypto');

function charge(cardToken, amount) {
  if (cardToken !== 'tok_ok' || !(amount > 0)) return { success: false, reference: null };
  return { success: true, reference: 'SIM-' + crypto.randomUUID().slice(0, 8) };
}
module.exports = { charge };
