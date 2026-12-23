# RankUp MCQ
SSC / HSC / ADMISSION / JOB MCQ Practice + Exam app (Flutter, com.shourov.rankupmcq) + Vercel admin/API in `web/`.

## App
- Categories: SSC, HSC, ADMISSION, JOB
- Practice: instant correct/wrong + explanation
- Exam: timer (1 min/question), result + review
- Student profile: name, mobile number, education class, school/college — saved on device and sent to API
- Questions: `https://rankup-mcq.vercel.app/api/questions?category=SSC` (override: `--dart-define=API_BASE=https://your-domain/api`); bundled sample 10/category fallback offline

## Build APK + AAB
Local (Flutter installed):
```
flutter pub get
flutter build apk --release
flutter build appbundle --release
```
Or push to GitHub — `.github/workflows/build.yml` builds APK+AAB and uploads artifact `rankup-mcq-release`.

## Web admin + API (Vercel)
Deploy `web/` folder on Vercel. Env vars: `DATABASE_URL` (Vercel Postgres/Neon), `ADMIN_USER` + `ADMIN_PASS` (admin panel login; set in Vercel only).
Admin panel: site root `/` — add MCQ (category, subject, question, 4 options, correct, explanation).
API: `GET /api/questions?category=SSC`, `POST /api/questions` (header `x-admin-key`), `POST /api/students`.
