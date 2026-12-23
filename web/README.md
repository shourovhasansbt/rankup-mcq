# RankUp MCQ — Web Admin + API

Vercel-ready admin panel and JSON API for the RankUp MCQ app
(SSC / HSC / ADMISSION / JOB). Black/white/red branding, logo at `public/logo.png`.

## Structure

```
web/
├── package.json          # pg dependency
├── vercel.json           # function config + CORS headers
├── api/
│   ├── _db.js            # Postgres/Neon pool (DATABASE_URL), auto-create tables, sample fallback
│   ├── questions.js      # GET list / POST add (admin)
│   └── students.js       # POST student profile
└── public/
    ├── index.html        # admin panel (add MCQ form + list)
    └── logo.png
```

## Deploy on Vercel

1. Push this repo to GitHub (or run `vercel` from this `web/` folder).
2. In Vercel: **Add New → Project → Import** the repo.
3. Set **Root Directory** to `web` (if the repo root is `mcq-app/`).
   Framework preset: **Other**. No build command needed.
4. Add the environment variables below (**Settings → Environment Variables**),
   then **Deploy**.
5. Open the deployment URL — the admin panel is at `/`, API under `/api/`.

### Database (Neon)

Create a free Postgres database at [neon.tech](https://neon.tech) (or use
Vercel's Neon integration: **Storage → Create Database → Neon**, which sets
`DATABASE_URL` automatically). Copy the connection string into `DATABASE_URL`.
Tables (`questions`, `students`) are created automatically on first request —
no migration step.

> Without `DATABASE_URL` the site still deploys: `GET /api/questions` returns
> built-in sample questions, and writes return `503` until the DB is connected.

## Environment variables

| Variable       | Required | Description                                                        |
| -------------- | -------- | ------------------------------------------------------------------ |
| `DATABASE_URL` | Yes*     | Postgres/Neon connection string, e.g. `postgresql://user:pass@host/db?sslmode=require` |
| `ADMIN_KEY`    | Yes      | Secret key for adding questions. Sent as the `x-admin-key` header / typed into the admin panel. Choose a long random value; never commit it. |

\* Optional only for a first look with sample questions (see note above).

## API

### `GET /api/questions?category=SSC|HSC|ADMISSION|JOB`

Returns a JSON array (omit `category` for all, newest first, max 500):

```json
[
  {
    "id": 1,
    "category": "SSC",
    "subject": "Bangla",
    "question": "বাংলাদেশের জাতীয় কবি কে?",
    "options": ["রবীন্দ্রনাথ ঠাকুর", "কাজী নজরুল ইসলাম", "জসীমউদ্দীন", "সুকান্ত ভট্টাচার্য"],
    "correctIndex": 1,
    "explanation": "কাজী নজরুল ইসলাম বাংলাদেশের জাতীয় কবি।"
  }
]
```

### `POST /api/questions` (admin)

Header: `x-admin-key: <ADMIN_KEY>`

```bash
curl -X POST https://YOUR-APP.vercel.app/api/questions \
  -H "Content-Type: application/json" \
  -H "x-admin-key: YOUR_ADMIN_KEY" \
  -d '{"category":"SSC","subject":"Math","question":"2 + 2 = ?",
       "options":["3","4","5","6"],"correctIndex":1,"explanation":"2 + 2 = 4"}'
```

Returns `201` with the created question. `401` = wrong/missing key,
`400` = invalid body (category must be SSC/HSC/ADMISSION/JOB, exactly 4 options,
`correctIndex` 0–3).

### `POST /api/students`

Saves a student profile; posting the same `phone` again updates it.

```bash
curl -X POST https://YOUR-APP.vercel.app/api/students \
  -H "Content-Type: application/json" \
  -d '{"name":"Md Shourov Mia","phone":"01XXXXXXXXX","class":"10","school":"Example High School"}'
```

`name` and `phone` are required; `class` (or `className`) and `school` are
optional. Returns `201` with the saved profile.

## Local development

```bash
cd web
npm install
ADMIN_KEY=dev-key DATABASE_URL=postgresql://... npx vercel dev
# http://localhost:3000  (admin panel),  /api/questions?category=SSC
npm run check   # node --check on all API files
```
