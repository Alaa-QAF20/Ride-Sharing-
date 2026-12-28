// Every API error has the same shape (SRS 8.2).
function fail(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}
module.exports = { fail };
