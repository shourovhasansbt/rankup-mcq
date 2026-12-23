// GET  /api/questions?category=SSC|HSC|ADMISSION|JOB   -> JSON list of questions
//      (omit category to get all; falls back to sample questions when
//       DATABASE_URL is not configured)
// POST /api/questions                          -> add a question (admin only)
//      Header: x-admin-key: <ADMIN_KEY env value>
//      Body: { category, subject, question, options[4], correctIndex, explanation? }
const { getDb, sampleQuestions, CATEGORIES, setCors, rowToQuestion, DB_MISSING } = require('./_db');
const { requireAdmin } = require('./_auth');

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

  try {
    if (req.method === 'GET') {
      const category = (req.query && req.query.category
        ? String(req.query.category)
        : ''
      ).toUpperCase();

      if (category && !CATEGORIES.includes(category)) {
        return res.status(400).json({
          error: `Invalid category. Use one of: ${CATEGORIES.join(', ')}`,
        });
      }

      const subject = String(req.query?.subject || '').trim();
      const chapter = String(req.query?.chapter || '').trim();
      const filt = (list) => list.filter((q) =>
        (!category || q.category === category) &&
        (!subject || q.subject === subject) &&
        (!chapter || (q.chapter || '') === chapter));
      const db = await getDb();
      if (!db) return res.status(200).json(filt(sampleQuestions));
      const cond = [], vals = [];
      if (category) { vals.push(category); cond.push(`category=$${vals.length}`); }
      if (subject) { vals.push(subject); cond.push(`subject=$${vals.length}`); }
      if (chapter) { vals.push(chapter); cond.push(`chapter=$${vals.length}`); }
      const { rows } = await db.query(
        `SELECT * FROM questions ${cond.length ? 'WHERE ' + cond.join(' AND ') : ''} ORDER BY id DESC LIMIT 500`, vals);

      // Empty table -> still show samples so the app/panel is never blank.
      if (rows.length === 0) return res.status(200).json(filt(sampleQuestions));
      return res.status(200).json(rows.map(rowToQuestion));
    }

    if (req.method === 'POST') {
      if (!requireAdmin(req, res)) return;

      const body = parseBody(req);
      if (!body) return res.status(400).json({ error: 'Invalid JSON body.' });

      const category = String(body.category || '').toUpperCase();
      const subject = String(body.subject || '').trim();
      const chapter = String(body.chapter || '').trim();
      const question = String(body.question || '').trim();
      const options = Array.isArray(body.options)
        ? body.options.map((o) => String(o).trim())
        : [];
      const correctIndex = Number(
        body.correctIndex ?? body.answerIndex ?? body.correct_index
      );
      const explanation = String(body.explanation || '').trim();

      if (!CATEGORIES.includes(category)) {
        return res.status(400).json({
          error: `category must be one of: ${CATEGORIES.join(', ')}`,
        });
      }
      if (!question) return res.status(400).json({ error: 'question is required.' });
      if (options.length !== 4 || options.some((o) => !o)) {
        return res.status(400).json({ error: 'options must be 4 non-empty strings.' });
      }
      if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
        return res.status(400).json({ error: 'correctIndex must be 0, 1, 2 or 3.' });
      }

      const db = await getDb();
      if (!db) {
        return res.status(503).json(DB_MISSING);
      }

      // Resolve/create subject + chapter so hierarchy stays consistent.
      let subjectId = body.subjectId || null, chapterId = body.chapterId || null;
      if (!subjectId && subject) {
        const r = await db.query(`INSERT INTO subjects(category,name) VALUES($1,$2)
          ON CONFLICT(category,name) DO UPDATE SET name=EXCLUDED.name RETURNING id`, [category, subject]);
        subjectId = r.rows[0].id;
      }
      if (!chapterId && chapter && subjectId) {
        const r = await db.query(`INSERT INTO chapters(subject_id,name) VALUES($1,$2)
          ON CONFLICT(subject_id,name) DO UPDATE SET name=EXCLUDED.name RETURNING id`, [subjectId, chapter]);
        chapterId = r.rows[0].id;
      }
      const { rows } = await db.query(
        `INSERT INTO questions (category, subject, chapter, subject_id, chapter_id, question, options, correct_index, explanation)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9) RETURNING *`,
        [category, subject, chapter, subjectId, chapterId, question, JSON.stringify(options), correctIndex, explanation]
      );
      return res.status(201).json(rowToQuestion(rows[0]));
    }

    res.setHeader('Allow', 'GET, POST, OPTIONS');
    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (err) {
    console.error('questions API error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
};
