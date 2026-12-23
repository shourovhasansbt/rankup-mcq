// GET /api/subjects?category=SSC ; POST {category,name} (admin)
const { getDb, sampleSubjects, CATEGORIES, setCors, DB_MISSING } = require('./_db');
const { requireAdmin, parseBody } = require('./_auth');
module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method === 'GET') {
      const category = String(req.query?.category || '').toUpperCase();
      const db = await getDb();
      if (!db) return res.status(200).json(category ? sampleSubjects.filter(s => s.category === category) : sampleSubjects);
      const { rows } = category
        ? await db.query('SELECT * FROM subjects WHERE category=$1 ORDER BY id', [category])
        : await db.query('SELECT * FROM subjects ORDER BY category,id');
      if (!rows.length) return res.status(200).json(category ? sampleSubjects.filter(s => s.category === category) : sampleSubjects);
      return res.status(200).json(rows);
    }
    if (req.method === 'POST') {
      if (!requireAdmin(req, res)) return;
      const body = parseBody(req) || {};
      const category = String(body.category || '').toUpperCase();
      const name = String(body.name || '').trim();
      if (!CATEGORIES.includes(category) || !name) return res.status(400).json({ error: 'Category ও subject-এর নাম লাগবে।' });
      const db = await getDb();
      if (!db) return res.status(503).json(DB_MISSING);
      const { rows } = await db.query(
        `INSERT INTO subjects(category,name) VALUES($1,$2)
         ON CONFLICT(category,name) DO UPDATE SET name=EXCLUDED.name RETURNING *`, [category, name]);
      return res.status(201).json(rows[0]);
    }
    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (e) { console.error(e); return res.status(500).json({ error: 'Internal server error.' }); }
};
