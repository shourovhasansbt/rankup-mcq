// POST /api/students -> save/update a student profile
// Body: { name, phone, education, school }   ("className" also accepted for class)
// Same phone again = profile is updated, not duplicated.
const { getDb, setCors, DB_MISSING } = require('./_db');
const { normalizePhone, hashPassword, verifyPassword } = require('./_password');

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return null; }
  }
  return req.body;
}

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  try {
    const body = parseBody(req);
    if (!body) return res.status(400).json({ error: 'Invalid JSON body.' });

    const name = String(body.name || '').trim();
    const phone = normalizePhone(body.phone);
    const password = String(body.password || '');
    const className = String(body.education ?? body.class ?? body.className ?? '').trim();
    const school = String(body.school || '').trim();
    const email = String(body.email || '').trim().toLowerCase();

    if (!name) return res.status(400).json({ error: 'name is required.' });
    if (!phone) return res.status(400).json({ error: 'phone is required.' });
    if (className && !['SSC','HSC','ADMISSION','JOB'].includes(className.toUpperCase())) {
      return res.status(400).json({ error: 'Education must be SSC, HSC, ADMISSION or JOB.' });
    }
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return res.status(400).json({ error: 'Valid email is required.' });
    }
    if (name.length > 120 || phone.length > 30 || email.length > 160 || className.length > 60 || school.length > 160) {
      return res.status(400).json({ error: 'A field is too long.' });
    }

    if (password && password.length < 6) return res.status(400).json({ error: 'Password কমপক্ষে ৬ অক্ষর দাও।' });
    const db = await getDb();
    if (!db) return res.status(503).json(DB_MISSING);
    const existing = (await db.query('SELECT password_hash FROM students WHERE phone=$1',[phone])).rows[0];
    if (!existing && !password) return res.status(400).json({ error: 'Password দাও।', code:'PASSWORD_REQUIRED' });
    if (existing && existing.password_hash && password && !verifyPassword(password, existing.password_hash)) {
      return res.status(401).json({ error: 'এই number-এ account আছে, password ভুল। Login করো।' });
    }
    const passwordHash = password ? hashPassword(password) : '';

    const { rows } = await db.query(
      // Name/phone/email are locked after first save: on conflict keep the
      // stored name, and keep stored email unless it was empty (first add).
      `INSERT INTO students (name, phone, email, class_name, school, password_hash)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (phone) DO UPDATE
         SET email = CASE WHEN students.email = '' THEN EXCLUDED.email ELSE students.email END,
             password_hash = CASE WHEN students.password_hash='' THEN EXCLUDED.password_hash ELSE students.password_hash END,
             class_name = EXCLUDED.class_name,
             school = EXCLUDED.school,
             updated_at = now()
       RETURNING id, name, phone, email, class_name, school, created_at, updated_at`,
      [name, phone, email, className, school, passwordHash]
    );

    const s = rows[0];
    return res.status(201).json({
      id: s.id,
      name: s.name,
      phone: s.phone,
      email: s.email,
      class: s.class_name, education: s.class_name,
      school: s.school,
      createdAt: s.created_at,
      updatedAt: s.updated_at,
    });
  } catch (err) {
    console.error('students API error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
};
