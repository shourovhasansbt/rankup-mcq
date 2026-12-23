// GET /api/chapters?subjectId=1  (or ?category=SSC&subject=Math)
// POST {subjectId, name} or {category, subject, name} (admin)
const { getDb, setCors, DB_MISSING } = require('./_db');
const { requireAdmin, parseBody } = require('./_auth');
const sampleChapters = [{ id: 'c-1', name: 'অধ্যায় ১' }, { id: 'c-2', name: 'অধ্যায় ২' }];
module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method === 'GET') {
      const db = await getDb();
      if (!db) return res.status(200).json(sampleChapters);
      let rows;
      if (req.query?.subjectId && /^\d+$/.test(String(req.query.subjectId))) {
        ({ rows } = await db.query('SELECT * FROM chapters WHERE subject_id=$1 ORDER BY id', [req.query.subjectId]));
      } else if (req.query?.category && req.query?.subject) {
        ({ rows } = await db.query(
          `SELECT c.* FROM chapters c JOIN subjects s ON s.id=c.subject_id
           WHERE s.category=$1 AND s.name=$2 ORDER BY c.id`,
          [String(req.query.category).toUpperCase(), String(req.query.subject)]));
      } else {
        ({ rows } = await db.query('SELECT * FROM chapters ORDER BY id'));
      }
      return res.status(200).json(rows.length ? rows : sampleChapters);
    }
    if (req.method === 'POST') {
      if (!requireAdmin(req, res)) return;
      const body = parseBody(req) || {};
      const name = String(body.name || '').trim();
      if (!name) return res.status(400).json({ error: 'অধ্যায়ের নাম লাগবে।' });
      const db = await getDb();
      if (!db) return res.status(503).json(DB_MISSING);
      let subjectId = body.subjectId;
      if (!subjectId && body.category && body.subject) {
        const r = await db.query(
          `INSERT INTO subjects(category,name) VALUES($1,$2)
           ON CONFLICT(category,name) DO UPDATE SET name=EXCLUDED.name RETURNING id`,
          [String(body.category).toUpperCase(), String(body.subject).trim()]);
        subjectId = r.rows[0].id;
      }
      if (!subjectId) return res.status(400).json({ error: 'Subject বেছে নিন।' });
      const { rows } = await db.query(
        `INSERT INTO chapters(subject_id,name) VALUES($1,$2)
         ON CONFLICT(subject_id,name) DO UPDATE SET name=EXCLUDED.name RETURNING *`, [subjectId, name]);
      return res.status(201).json(rows[0]);
    }
    if (req.method === 'DELETE') {
      if (!requireAdmin(req, res)) return;
      const db = await getDb(); if (!db) return res.status(503).json(DB_MISSING);
      await db.query('DELETE FROM chapters WHERE id=$1', [req.query.id]);
      return res.status(200).json({ deleted: true });
    }
    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (e) { console.error(e); return res.status(500).json({ error: 'Internal server error.' }); }
};
