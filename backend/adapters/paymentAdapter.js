// FR-24: local payment simulation; this adapter never handles real card data or money.
const crypto = require('crypto');

function charge(cardToken, amount) {
  if (cardToken !== 'tok_ok' || !Number.isFinite(amount) || amount <= 0) {
    return { success: false, reference: null };
  }
  return { success: true, reference: `SIM-${crypto.randomUUID().slice(0, 8)}` };
}

module.exports = { charge };
