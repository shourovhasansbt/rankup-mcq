# RankUp MCQ
SSC / HSC / ADMISSION / JOB MCQ Practice + Exam app (Flutter, com.shourov.rankupmcq) + Vercel admin/API in `web/`.

## App
- Categories: SSC, HSC, ADMISSION, JOB
- Practice: instant correct/wrong + explanation
- Exam: setup page — select MCQ count (slider/chips/all) + time in minutes (slider/chips), shuffled questions, result + review
- Login first: name, mobile, email, education (SSC/HSC/ADMISSION/JOB), school — saved on device + DB
- Profile: name/mobile/email locked (cannot change), education + school editable, Logout button
- Math notation in question/options/explanation: `x^2`, `x^{10}`, `H_2O`, `v^2=u^2+2as` renders superscript/subscript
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
Admin panel: site root `/` — add/edit/delete MCQ (category, subject, chapter, question, 4 options, correct, explanation) with live math preview.
API: `GET/POST /api/questions`, `PUT|PATCH/DELETE /api/questions?id=` (admin Bearer token), `POST /api/students` (name/phone/email locked after first save).
