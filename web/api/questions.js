// GET    /api/questions?category=SSC|HSC|ADMISSION|JOB[&subject=&chapter=]
// POST   /api/questions            -> add question (admin only)
// PUT|PATCH /api/questions?id=<id> -> edit question (admin only)
// DELETE /api/questions?id=<id>    -> delete question (admin only)
// Admin auth: Authorization: Bearer <login token> (or legacy x-admin-key).
// Body: { category, subject, chapter, question, options[4], correctIndex, explanation? }
// Math notation in question/options/explanation: x^2, x^{10}, H_2O, H_{2}O.
const { getDb, sampleQuestions, CATEGORIES, setCors, rowToQuestion, DB_MISSING } = require('./_db');
const { requireAdmin } = require('./_auth');

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return null; }
  }
  return req.body;
}

// Returns {data} or {error}
function validate(body) {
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
    return { error: `category must be one of: ${CATEGORIES.join(', ')}` };
  }
  if (!question) return { error: 'question is required.' };
  if (options.length !== 4 || options.some((o) => !o)) {
    return { error: 'options must be 4 non-empty strings.' };
  }
  if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
    return { error: 'correctIndex must be 0, 1, 2 or 3.' };
  }
  return { data: { category, subject, chapter, question, options, correctIndex, explanation } };
}

// Resolve/create subject + chapter so hierarchy stays consistent.
async function resolveIds(db, body, d) {
  let subjectId = body.subjectId || null, chapterId = body.chapterId || null;
  if (!subjectId && d.subject) {
    const r = await db.query(`INSERT INTO subjects(category,name) VALUES($1,$2)
      ON CONFLICT(category,name) DO UPDATE SET name=EXCLUDED.name RETURNING id`, [d.category, d.subject]);
    subjectId = r.rows[0].id;
  }
  if (!chapterId && d.chapter && subjectId) {
    const r = await db.query(`INSERT INTO chapters(subject_id,name) VALUES($1,$2)
      ON CONFLICT(subject_id,name) DO UPDATE SET name=EXCLUDED.name RETURNING id`, [subjectId, d.chapter]);
    chapterId = r.rows[0].id;
  }
  return { subjectId, chapterId };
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

    if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
      if (!requireAdmin(req, res)) return;
      const body = parseBody(req);
      if (!body) return res.status(400).json({ error: 'Invalid JSON body.' });
      const { data: d, error } = validate(body);
      if (error) return res.status(400).json({ error });

      const db = await getDb();
      if (!db) return res.status(503).json(DB_MISSING);
      const { subjectId, chapterId } = await resolveIds(db, body, d);

      if (req.method === 'POST') {
        const { rows } = await db.query(
          `INSERT INTO questions (category, subject, chapter, subject_id, chapter_id, question, options, correct_index, explanation)
           VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9) RETURNING *`,
          [d.category, d.subject, d.chapter, subjectId, chapterId, d.question, JSON.stringify(d.options), d.correctIndex, d.explanation]
        );
        return res.status(201).json(rowToQuestion(rows[0]));
      }

      const id = Number(req.query?.id ?? body.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Valid question id is required (?id=).' });
      }
      const { rows } = await db.query(
        `UPDATE questions SET category=$1, subject=$2, chapter=$3, subject_id=$4,
           chapter_id=$5, question=$6, options=$7::jsonb, correct_index=$8, explanation=$9
         WHERE id=$10 RETURNING *`,
        [d.category, d.subject, d.chapter, subjectId, chapterId, d.question, JSON.stringify(d.options), d.correctIndex, d.explanation, id]
      );
      if (rows.length === 0) return res.status(404).json({ error: 'Question not found.' });
      return res.status(200).json(rowToQuestion(rows[0]));
    }

    if (req.method === 'DELETE') {
      if (!requireAdmin(req, res)) return;
      const body = parseBody(req) || {};
      const id = Number(req.query?.id ?? body.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Valid question id is required (?id=).' });
      }
      const db = await getDb();
      if (!db) return res.status(503).json(DB_MISSING);
      const { rows } = await db.query(
        'DELETE FROM questions WHERE id=$1 RETURNING id', [id]);
      if (rows.length === 0) return res.status(404).json({ error: 'Question not found.' });
      return res.status(200).json({ deleted: true, id: rows[0].id });
    }

    res.setHeader('Allow', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (err) {
    console.error('questions API error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
};
