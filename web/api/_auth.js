// Admin auth via Vercel env: ADMIN_USER + ADMIN_PASS (set in Vercel, never in code).
// Legacy ADMIN_KEY header also accepted if set.
const crypto = require('crypto');

function configured() {
  return Boolean(process.env.ADMIN_USER && process.env.ADMIN_PASS);
}
function safeEq(a, b) {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
function makeToken() {
  const exp = Date.now() + 7 * 24 * 3600 * 1000;
  const payload = Buffer.from(JSON.stringify({ u: process.env.ADMIN_USER, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', process.env.ADMIN_PASS).update(payload).digest('base64url');
  return payload + '.' + sig;
}
function verifyToken(token) {
  if (!configured() || !token || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const expect = crypto.createHmac('sha256', process.env.ADMIN_PASS).update(payload).digest('base64url');
  if (!safeEq(sig, expect)) return false;
  try {
    const d = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return d.u === process.env.ADMIN_USER && d.exp > Date.now();
  } catch { return false; }
}
// Returns true if authorized; otherwise sends response and returns false.
function requireAdmin(req, res) {
  if (process.env.ADMIN_KEY && req.headers['x-admin-key'] === process.env.ADMIN_KEY) return true;
  if (!configured()) {
    res.status(503).json({ error: 'Admin login এখনো সেট হয়নি: Vercel-এ ADMIN_USER ও ADMIN_PASS env সেট করতে হবে।', code: 'ADMIN_NOT_CONFIGURED' });
    return false;
  }
  const auth = String(req.headers.authorization || '');
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (verifyToken(token)) return true;
  res.status(401).json({ error: 'Login করুন (username/password ভুল বা session শেষ)।' });
  return false;
}
function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return null; } }
  return req.body;
}
module.exports = { configured, safeEq, makeToken, requireAdmin, parseBody };
