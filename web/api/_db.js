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
      category TEXT NOT NULL CHECK (category IN ('SSC', 'HSC', 'ADMISSION', 'JOB')),
      subject TEXT NOT NULL DEFAULT '',
      question TEXT NOT NULL,
      options JSONB NOT NULL,
      correct_index INTEGER NOT NULL CHECK (correct_index >= 0 AND correct_index <= 3),
      explanation TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS idx_questions_category ON questions (category, id DESC);
    CREATE TABLE IF NOT EXISTS subjects (
      id SERIAL PRIMARY KEY,
      category TEXT NOT NULL CHECK (category IN ('SSC', 'HSC', 'ADMISSION', 'JOB')),
      name TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE(category, name)
    );
    CREATE TABLE IF NOT EXISTS chapters (
      id SERIAL PRIMARY KEY,
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE(subject_id, name)
    );
    ALTER TABLE questions ADD COLUMN IF NOT EXISTS chapter TEXT NOT NULL DEFAULT '';
    ALTER TABLE questions ADD COLUMN IF NOT EXISTS subject_id INTEGER REFERENCES subjects(id);
    ALTER TABLE questions ADD COLUMN IF NOT EXISTS chapter_id INTEGER REFERENCES chapters(id);
    CREATE TABLE IF NOT EXISTS students (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL UNIQUE,
      class_name TEXT NOT NULL DEFAULT '',
      school TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    ALTER TABLE students ADD COLUMN IF NOT EXISTS email TEXT NOT NULL DEFAULT '';
    ALTER TABLE students ADD COLUMN IF NOT EXISTS password_hash TEXT NOT NULL DEFAULT '';
  `);
  // Migrate old CHECK constraints so ADMISSION is allowed on existing DBs.
  await p.query(`
    ALTER TABLE questions DROP CONSTRAINT IF EXISTS questions_category_check;
    ALTER TABLE questions ADD CONSTRAINT questions_category_check CHECK (category IN ('SSC','HSC','ADMISSION','JOB'));
    ALTER TABLE subjects DROP CONSTRAINT IF EXISTS subjects_category_check;
    ALTER TABLE subjects ADD CONSTRAINT subjects_category_check CHECK (category IN ('SSC','HSC','ADMISSION','JOB'));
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

const CATEGORIES = ['SSC', 'HSC', 'ADMISSION', 'JOB'];

// Served when no database is configured yet (and as seed examples).
const sampleQuestions = [
  {
    id: 'sample-1',
    category: 'SSC',
    subject: 'Bangla', chapter: 'অধ্যায় ১',
    question: 'বাংলাদেশের জাতীয় কবি কে?',
    options: ['রবীন্দ্রনাথ ঠাকুর', 'কাজী নজরুল ইসলাম', 'জসীমউদ্দীন', 'সুকান্ত ভট্টাচার্য'],
    correctIndex: 1,
    explanation: 'কাজী নজরুল ইসলাম বাংলাদেশের জাতীয় কবি।',
  },
  {
    id: 'sample-2',
    category: 'SSC',
    subject: 'Math', chapter: 'অধ্যায় ১',
    question: 'If x + 5 = 12, what is x?',
    options: ['5', '6', '7', '8'],
    correctIndex: 2,
    explanation: 'x = 12 - 5 = 7.',
  },
  {
    id: 'sample-3',
    category: 'HSC',
    subject: 'ICT', chapter: 'অধ্যায় ১',
    question: 'Which of the following is a volatile memory?',
    options: ['ROM', 'RAM', 'Hard Disk', 'SSD'],
    correctIndex: 1,
    explanation: 'RAM loses its data when power is off.',
  },
  {
    id: 'sample-4',
    category: 'HSC',
    subject: 'Physics', chapter: 'অধ্যায় ১',
    question: 'What is the SI unit of force?',
    options: ['Joule', 'Watt', 'Newton', 'Pascal'],
    correctIndex: 2,
    explanation: 'Force is measured in newtons (N).',
  },
  {
    id: 'sample-adm-1', category: 'ADMISSION', subject: 'Bangla', chapter: 'অধ্যায় ১',
    question: 'বাংলা সাহিত্যের প্রাচীন যুগের নিদর্শন কোনটি?',
    options: ['চর্যাপদ', 'মঙ্গলকাব্য', 'বৈষ্ণব পদাবলি', 'পুঁথি সাহিত্য'], correctIndex: 0,
    explanation: 'চর্যাপদ প্রাচীন যুগের নিদর্শন।',
  },
  {
    id: 'sample-5',
    category: 'JOB',
    subject: 'General Knowledge', chapter: 'অধ্যায় ১',
    question: 'বাংলাদেশের রাজধানী কোনটি?',
    options: ['চট্টগ্রাম', 'খুলনা', 'ঢাকা', 'রাজশাহী'],
    correctIndex: 2,
    explanation: 'ঢাকা বাংলাদেশের রাজধানী।',
  },
  {
    id: 'sample-6',
    category: 'JOB',
    subject: 'English', chapter: 'অধ্যায় ১',
    question: 'Choose the correct synonym of "Rapid".',
    options: ['Slow', 'Fast', 'Weak', 'Calm'],
    correctIndex: 1,
    explanation: 'Rapid means fast.',
  },
];

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-admin-key, Authorization');
}

function rowToQuestion(row) {
  return {
    id: row.id,
    category: row.category,
    subject: row.subject,
    chapter: row.chapter || '',
    subjectId: row.subject_id || null,
    chapterId: row.chapter_id || null,
    question: row.question,
    options: row.options,
    correctIndex: row.correct_index,
    explanation: row.explanation,
    createdAt: row.created_at,
  };
}

const sampleSubjects = [
  {id:'s-ssc-bangla',category:'SSC',name:'Bangla'},{id:'s-ssc-math',category:'SSC',name:'Math'},
  {id:'s-ssc-english',category:'SSC',name:'English'},{id:'s-ssc-science',category:'SSC',name:'Science'},
  {id:'s-ssc-ict',category:'SSC',name:'ICT'},
  {id:'s-hsc-physics',category:'HSC',name:'Physics'},{id:'s-hsc-chemistry',category:'HSC',name:'Chemistry'},
  {id:'s-hsc-biology',category:'HSC',name:'Biology'},{id:'s-hsc-math',category:'HSC',name:'Math'},
  {id:'s-hsc-bangla',category:'HSC',name:'Bangla'},{id:'s-hsc-ict',category:'HSC',name:'ICT'},
  {id:'s-adm-bangla',category:'ADMISSION',name:'Bangla'},{id:'s-adm-english',category:'ADMISSION',name:'English'},{id:'s-adm-math',category:'ADMISSION',name:'Math'},{id:'s-adm-gk',category:'ADMISSION',name:'General Knowledge'},{id:'s-adm-ict',category:'ADMISSION',name:'ICT'},
  {id:'s-job-bangla',category:'JOB',name:'Bangla'},{id:'s-job-math',category:'JOB',name:'Math'},
  {id:'s-job-english',category:'JOB',name:'English'},{id:'s-job-gk',category:'JOB',name:'General Knowledge'},
  {id:'s-job-ict',category:'JOB',name:'ICT'},
];
const DB_MISSING = { error: 'Database এখনো connect হয়নি (Vercel-এ DATABASE_URL সেট করতে হবে), তাই save করা যাচ্ছে না।', code: 'DB_NOT_CONFIGURED' };
module.exports = { getDb, sampleQuestions, sampleSubjects, CATEGORIES, setCors, rowToQuestion, DB_MISSING };
