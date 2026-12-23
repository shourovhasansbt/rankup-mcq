// POST /api/login {username, password} -> {token}
const { setCors } = require('./_db');
const { configured, safeEq, makeToken, parseBody } = require('./_auth');
module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  if (!configured()) return res.status(503).json({ error: 'Admin login এখনো সেট হয়নি: Vercel-এ ADMIN_USER ও ADMIN_PASS env সেট করতে হবে।', code: 'ADMIN_NOT_CONFIGURED' });
  const body = parseBody(req) || {};
  if (safeEq(body.username, process.env.ADMIN_USER) && safeEq(body.password, process.env.ADMIN_PASS)) {
    return res.status(200).json({ ok: true, token: makeToken() });
  }
  return res.status(401).json({ error: 'Username বা password ভুল।' });
};
