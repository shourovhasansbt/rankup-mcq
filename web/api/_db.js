// Shared Postgres (Neon) helper for RankUp MCQ API.
// Uses DATABASE_URL env var. When it is not set, callers fall back to
// sample questions (GET) / a clear 503 (writes) so the deploy still works
// for a first look before the database is connected.
const { Pool } = require('pg');

let pool = null;
let initPromise = null;

function getPool() {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (!pool) {
    const isLocal = /@(localhost|127\.0\.0\.1)/.test(url);
    pool = new Pool({
      connectionString: url,
      // Neon / hosted Postgres requires SSL; local Postgres usually does not.
      ssl: isLocal ? false : { rejectUnauthorized: false },
      max: 5,
    });
  }
  return pool;
}

async function ensureTables(p) {
  await p.query(`
    CREATE TABLE IF NOT EXISTS questions (
      id SERIAL PRIMARY KEY,
      category TEXT NOT NULL CHECK (category IN ('SSC', 'HSC', 'JOB')),
      subject TEXT NOT NULL DEFAULT '',
      question TEXT NOT NULL,
      options JSONB NOT NULL,
      correct_index INTEGER NOT NULL CHECK (correct_index >= 0 AND correct_index <= 3),
      explanation TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS idx_questions_category ON questions (category, id DESC);
    CREATE TABLE IF NOT EXISTS students (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL UNIQUE,
      class_name TEXT NOT NULL DEFAULT '',
      school TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);
}

// Returns a ready pool, or null when DATABASE_URL is not configured.
async function getDb() {
  const p = getPool();
  if (!p) return null;
  if (!initPromise) {
    initPromise = ensureTables(p).catch((err) => {
      initPromise = null; // allow retry on next request
      throw err;
    });
  }
  await initPromise;
  return p;
}

const CATEGORIES = ['SSC', 'HSC', 'JOB'];

// Served when no database is configured yet (and as seed examples).
const sampleQuestions = [
  {
    id: 'sample-1',
    category: 'SSC',
    subject: 'Bangla',
    question: 'বাংলাদেশের জাতীয় কবি কে?',
    options: ['রবীন্দ্রনাথ ঠাকুর', 'কাজী নজরুল ইসলাম', 'জসীমউদ্দীন', 'সুকান্ত ভট্টাচার্য'],
    correctIndex: 1,
    explanation: 'কাজী নজরুল ইসলাম বাংলাদেশের জাতীয় কবি।',
  },
  {
    id: 'sample-2',
    category: 'SSC',
    subject: 'Math',
    question: 'If x + 5 = 12, what is x?',
    options: ['5', '6', '7', '8'],
    correctIndex: 2,
    explanation: 'x = 12 - 5 = 7.',
  },
  {
    id: 'sample-3',
    category: 'HSC',
    subject: 'ICT',
    question: 'Which of the following is a volatile memory?',
    options: ['ROM', 'RAM', 'Hard Disk', 'SSD'],
    correctIndex: 1,
    explanation: 'RAM loses its data when power is off.',
  },
  {
    id: 'sample-4',
    category: 'HSC',
    subject: 'Physics',
    question: 'What is the SI unit of force?',
    options: ['Joule', 'Watt', 'Newton', 'Pascal'],
    correctIndex: 2,
    explanation: 'Force is measured in newtons (N).',
  },
  {
    id: 'sample-5',
    category: 'JOB',
    subject: 'General Knowledge',
    question: 'বাংলাদেশের রাজধানী কোনটি?',
    options: ['চট্টগ্রাম', 'খুলনা', 'ঢাকা', 'রাজশাহী'],
    correctIndex: 2,
    explanation: 'ঢাকা বাংলাদেশের রাজধানী।',
  },
  {
    id: 'sample-6',
    category: 'JOB',
    subject: 'English',
    question: 'Choose the correct synonym of "Rapid".',
    options: ['Slow', 'Fast', 'Weak', 'Calm'],
    correctIndex: 1,
    explanation: 'Rapid means fast.',
  },
];

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-admin-key');
}

function rowToQuestion(row) {
  return {
    id: row.id,
    category: row.category,
    subject: row.subject,
    question: row.question,
    options: row.options,
    correctIndex: row.correct_index,
    explanation: row.explanation,
    createdAt: row.created_at,
  };
}

module.exports = { getDb, sampleQuestions, CATEGORIES, setCors, rowToQuestion };
