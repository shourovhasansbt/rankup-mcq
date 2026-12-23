// GET  /api/questions?category=SSC|HSC|JOB   -> JSON list of questions
//      (omit category to get all; falls back to sample questions when
//       DATABASE_URL is not configured)
// POST /api/questions                          -> add a question (admin only)
//      Header: x-admin-key: <ADMIN_KEY env value>
//      Body: { category, subject, question, options[4], correctIndex, explanation? }
const { getDb, sampleQuestions, CATEGORIES, setCors, rowToQuestion } = require('./_db');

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

      const db = await getDb();
      if (!db) {
        const list = category
          ? sampleQuestions.filter((q) => q.category === category)
          : sampleQuestions;
        return res.status(200).json(list);
      }

      const { rows } = category
        ? await db.query(
            'SELECT * FROM questions WHERE category = $1 ORDER BY id DESC LIMIT 500',
            [category]
          )
        : await db.query('SELECT * FROM questions ORDER BY id DESC LIMIT 500');

      // Empty table -> still show samples so the app/panel is never blank.
      if (rows.length === 0) {
        const list = category
          ? sampleQuestions.filter((q) => q.category === category)
          : sampleQuestions;
        return res.status(200).json(list);
      }
      return res.status(200).json(rows.map(rowToQuestion));
    }

    if (req.method === 'POST') {
      const adminKey = process.env.ADMIN_KEY;
      if (!adminKey) {
        return res.status(503).json({
          error: 'ADMIN_KEY is not configured on the server.',
        });
      }
      if (req.headers['x-admin-key'] !== adminKey) {
        return res.status(401).json({ error: 'Invalid or missing x-admin-key header.' });
      }

      const body = parseBody(req);
      if (!body) return res.status(400).json({ error: 'Invalid JSON body.' });

      const category = String(body.category || '').toUpperCase();
      const subject = String(body.subject || '').trim();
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
        return res.status(503).json({
          error: 'DATABASE_URL is not configured; cannot save questions yet.',
        });
      }

      const { rows } = await db.query(
        `INSERT INTO questions (category, subject, question, options, correct_index, explanation)
         VALUES ($1, $2, $3, $4::jsonb, $5, $6)
         RETURNING *`,
        [category, subject, question, JSON.stringify(options), correctIndex, explanation]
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
