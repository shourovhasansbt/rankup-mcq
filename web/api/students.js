// POST /api/students -> save/update a student profile
// Body: { name, phone, education, school }   ("className" also accepted for class)
// Same phone again = profile is updated, not duplicated.
const { getDb, setCors, DB_MISSING } = require('./_db');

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
    const phone = String(body.phone || '').trim();
    const className = String(body.education ?? body.class ?? body.className ?? '').trim();
    const school = String(body.school || '').trim();

    if (!name) return res.status(400).json({ error: 'name is required.' });
    if (!phone) return res.status(400).json({ error: 'phone is required.' });
    if (className && !['SSC','HSC','ADMISSION','JOB'].includes(className.toUpperCase())) {
      return res.status(400).json({ error: 'Education must be SSC, HSC, ADMISSION or JOB.' });
    }
    if (name.length > 120 || phone.length > 30 || className.length > 60 || school.length > 160) {
      return res.status(400).json({ error: 'A field is too long.' });
    }

    const db = await getDb();
    if (!db) {
      return res.status(503).json(DB_MISSING);
    }

    const { rows } = await db.query(
      `INSERT INTO students (name, phone, class_name, school)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (phone) DO UPDATE
         SET name = EXCLUDED.name,
             class_name = EXCLUDED.class_name,
             school = EXCLUDED.school,
             updated_at = now()
       RETURNING id, name, phone, class_name, school, created_at, updated_at`,
      [name, phone, className, school]
    );

    const s = rows[0];
    return res.status(201).json({
      id: s.id,
      name: s.name,
      phone: s.phone,
      class: s.class_name,
      school: s.school,
      createdAt: s.created_at,
      updatedAt: s.updated_at,
    });
  } catch (err) {
    console.error('students API error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
};
