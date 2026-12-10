# SmartEval

**AI-Assisted Automated Answer Evaluation Platform**

SmartEval is a full-stack platform that lets a teacher create assessments, lets students
answer (typed, handwritten, or code), and then evaluates those answers with AI while keeping
a teacher in full control of the final marks.

It supports two delivery modes:

- **Online** — students type answers or write/upload code and get AI feedback.
- **Offline** — a non-teaching staff member uploads a single scanned PDF containing many
  students' handwritten answer sheets. The platform splits the PDF into pages, reads the
  roll numbers and handwriting with OCR, groups the pages by student, maps each answer to
  the right question, and produces AI scores for the teacher to review.

Nothing is ever auto-published: AI produces a *suggested* score, and only a teacher can
approve it.

---

## Table of contents

1. [Features](#features)
2. [Architecture](#architecture)
3. [Tech stack](#tech-stack)
4. [Repository layout](#repository-layout)
5. [Prerequisites](#prerequisites)
6. [Setup & run](#setup--run)
7. [Environment variables](#environment-variables)
8. [Demo accounts](#demo-accounts)
9. [How the offline (handwritten) workflow works](#how-the-offline-handwritten-workflow-works)
10. [API overview](#api-overview)
11. [Testing](#testing)
12. [Troubleshooting](#troubleshooting)

---

## Features

- **Role-based access** — `student`, `teacher`, `staff` (non-teaching / examination cell) and `admin`, each with a dedicated portal.
- **Assessment authoring** — a wizard to create an assessment with questions, model answers, expected concepts, keywords and a marks rubric.
- **Question types** — text, handwritten (OCR), and programming (executed against real test cases).
- **Handwriting OCR** — Microsoft **TrOCR** reads scanned/handwritten pages; PDFs with a digital text layer are read directly for speed and exactness.
- **Semantic AI evaluation** — **SBERT** compares a student answer to the model answer + rubric and returns a suggested score, a per-criterion rubric breakdown, matched/missing concepts and written feedback.
- **Code evaluation** — programming answers are executed against the question's test cases through **Judge0** when configured, otherwise through a local subprocess sandbox.
- **Bulk offline processing** — upload one class PDF → automatic page grouping, roll-number detection, per-student sheets and question-wise answer extraction.
- **Manual corrections** — uncertain roll numbers, page ownership or OCR text can be corrected by staff/teachers, and the job can be re-run safely.
- **Safe continuation** — interrupted bulk jobs are detected and resumed on server restart without duplicating data.
- **Teacher review workflow** — answers move through `Submitted → Processing → AI Evaluated → Needs Review → Approved → Published`, with status history and audit logging; assessments have their own `Draft → … → Published` lifecycle.
- **Analytics & dashboards** for teacher, staff and admin, plus notifications.

---

## Architecture

SmartEval is three independent services plus a database:

```
┌────────────────────┐      REST/JSON      ┌────────────────────┐      REST/JSON      ┌────────────────────┐
│      Frontend      │ ──────────────────► │      Backend       │ ──────────────────► │     AI Service     │
│  React + Vite :5173│ ◄────────────────── │ Node/Express :5000 │ ◄────────────────── │  FastAPI/Py :8000  │
└────────────────────┘                     └─────────┬──────────┘                     └────────────────────┘
                                                     │ SQL
                                                     ▼
                                           ┌────────────────────┐
                                           │    PostgreSQL      │
                                           │      :5432         │
                                           └────────────────────┘
```

| Service | Port | Responsibility |
| --- | --- | --- |
| **frontend** | 5173 | React SPA — teacher / student / staff / admin portals |
| **backend** | 5000 | Auth, business logic, PostgreSQL access, file storage, bulk-processing orchestration |
| **ai-service** | 8000 | TrOCR (OCR), SBERT (semantic scoring), code execution |
| **PostgreSQL** | 5432 | Primary datastore (database `smarteval`) |

The backend is the only service that talks to the database. The AI service is stateless and
returns honest errors (HTTP 503) when a model is unavailable rather than inventing results.

---

## Tech stack

**Frontend**
- React 18 + TypeScript, Vite, Tailwind CSS
- React Router, Axios, Recharts, Framer Motion, Sonner (toasts)
- Monaco Editor (code answers), Lucide icons

**Backend**
- Node.js (ES modules) + Express 4
- PostgreSQL via `pg`, Zod validation, JWT auth (`jsonwebtoken`), bcryptjs
- `multer` for uploads, Helmet + CORS + rate limiting
- Node's built-in test runner (`node --test`)

**AI service**
- Python 3.11 + FastAPI + Uvicorn
- PyTorch + Transformers — **TrOCR** for handwritten/printed OCR
- Sentence-Transformers — **SBERT** (`all-MiniLM-L6-v2`) for semantic similarity
- PyMuPDF (PDF rasterising/text), OpenCV, Pillow, NumPy (pinned `<2`)
- Optional Judge0 for sandboxed code execution

---

## Repository layout

```
SmartEval_1/
├── backend/                     # Node/Express API
│   ├── src/
│   │   ├── app.js               # Express app + route mounting
│   │   ├── server.js            # Entry point (http server + job recovery)
│   │   ├── config/              # env + pg pool
│   │   ├── middleware/          # auth, error handler, rate limit, validation
│   │   ├── migrations/          # 001…005 SQL schema migrations
│   │   ├── routes/              # auth, assessment, submission, evaluation, bulk, files, admin…
│   │   ├── services/            # aiService, aiRunner, bulkProcessor
│   │   ├── scripts/             # migrate.js, seed.js, reset.js
│   │   └── utils/               # response, view mappers (leak-safety), pdfSafety
│   ├── tests/                   # unit / api / workflow / regression / staff / restart / ai
│   └── uploads0/                # uploaded files + per-page images (runtime data)
│
├── ai-service/                  # Python FastAPI AI/ML service
│   ├── app/
│   │   ├── main.py              # FastAPI app + endpoints
│   │   ├── ocr.py               # TrOCR + PDF text-layer extraction
│   │   ├── semantic.py          # SBERT semantic scoring + rubric breakdown
│   │   ├── code_eval.py         # Judge0 / local subprocess execution
│   │   ├── models.py            # lazy model loading
│   │   ├── schemas.py           # pydantic request/response models
│   │   └── config.py            # .env-driven settings
│   ├── requirements.txt
│   └── run.py                   # `python run.py` launcher
│
└── frontend/                    # React + Vite SPA
    └── src/
        ├── pages/               # teacher / student / staff / admin portals
        ├── components/          # UI + feature components (bulk, evaluation, submission…)
        ├── services/            # typed API clients
        ├── contexts/ hooks/ utils/ data/ types/
        └── App.tsx
```

---

## Prerequisites

| Tool | Version |
| --- | --- |
| Node.js | 18+ (20 LTS recommended — uses global `fetch`, `node --test`, `node --watch`) |
| PostgreSQL | 13+ running on `localhost:5432` |
| Python | 3.11 (for the AI service) |

The AI service is **CPU-only** in this setup. The first OCR run downloads the TrOCR model
(~2 GB for `trocr-large-handwritten`), so the initial call is slow; later calls are fast.

---

## Setup & run

Run the three services in **three separate terminals**. Start order: **PostgreSQL → AI service → backend → frontend**.

### 1. Database

Create the database (tables are created by the migrations):

```bash
psql -U postgres -c "CREATE DATABASE smarteval;"
```

### 2. Backend (`http://localhost:5000`)

```bash
cd backend
npm install
copy .env.example .env      # Windows  (cp on macOS/Linux) — then edit the values
npm run migrate             # create/upgrade the schema
npm run seed                # optional: load demo users, assessments, submissions
npm run dev                 # start (auto-reloads) — or: npm start
```

Key `.env` values to set: `DATABASE_*`, `JWT_SECRET`, `AI_SERVICE_URL`, `UPLOAD_DIR`.

### 3. AI service (`http://localhost:8000`)

```bash
cd ai-service
python -m venv .venv
.venv\Scripts\activate      # Windows  (source .venv/bin/activate on macOS/Linux)
pip install -r requirements.txt
copy .env.example .env      # cp on macOS/Linux
python run.py               # serves app.main:app on 127.0.0.1:8000
```

Verify it is healthy (and that the models loaded):

```bash
curl http://localhost:8000/health
```

### 4. Frontend (`http://localhost:5173`)

```bash
cd frontend
npm install
npm run dev
```

The frontend reads `frontend/.env`:

```
VITE_API_BASE_URL=http://localhost:5000/api
VITE_USE_MOCKS=false
```

Keep `VITE_USE_MOCKS=false` to talk to the real backend. Set it to `true` only for UI work
with no backend running.

Then open **http://localhost:5173** and log in with a demo account below.

---

## Environment variables

### `backend/.env`

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `5000` | API port |
| `NODE_ENV` | `development` | Environment |
| `DATABASE_HOST` | `localhost` | PostgreSQL host |
| `DATABASE_PORT` | `5432` | PostgreSQL port |
| `DATABASE_NAME` | `smarteval` | Database name |
| `DATABASE_USER` | `postgres` | Database user |
| `DATABASE_PASSWORD` | — | Database password |
| `JWT_SECRET` | — | **Set a strong random secret (≥32 bytes)** |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `FRONTEND_URL` | `http://localhost:5173` | Allowed CORS origin(s), comma-separated |
| `AI_SERVICE_URL` | `http://localhost:8000` | AI service base URL |
| `UPLOAD_DIR` | `./uploads` | Where uploaded files and page images are stored |
| `MAX_UPLOAD_SIZE_MB` | `10` | Max upload size |

### `ai-service/.env`

| Variable | Default | Description |
| --- | --- | --- |
| `AI_HOST` / `AI_PORT` | `127.0.0.1` / `8000` | Bind address |
| `OCR_MODEL` | `microsoft/trocr-large-handwritten` | Main OCR model (best on handwriting) |
| `OCR_ID_MODEL` | `microsoft/trocr-small-handwritten` | Extra pass for roll numbers / IDs |
| `OCR_ENABLED` | `true` | Toggle OCR |
| `SBERT_MODEL` | `sentence-transformers/all-MiniLM-L6-v2` | Semantic model |
| `SEMANTIC_ENABLED` | `true` | Toggle semantic scoring |
| `CONCEPT_THRESHOLD` | `0.45` | Similarity above which a concept counts as "covered" |
| `PAGE_IMAGE_DIR` | *(empty)* | If set, writes one PNG per rasterised PDF page |
| `JUDGE0_URL` / `JUDGE0_API_KEY` | *(empty)* | Optional Judge0; falls back to a local sandbox when empty |

---

## Demo accounts

After `npm run seed` (all passwords are `demo1234`):

| Role | Email | Notes |
| --- | --- | --- |
| Teacher | `pppatil@sgmail.com` | Creates assessments, reviews & approves marks |
| Staff | `sunil.kadam@smarteval.edu` | Uploads/processes bulk answer-sheet PDFs |
| Student | `sneha.desai@smarteval.edu` | Answers assessments, views results |
| Admin | `admin@smarteval.edu` | User & subject management |

Other seeded teachers: `meera.kulkarni@smarteval.edu`, `anil.deshpande@smarteval.edu`.
All 12 seeded student accounts also use `demo1234`.

---

## How the offline (handwritten) workflow works

1. **Teacher** creates an **offline** assessment with questions (model answers, expected concepts, rubric) and enrolls students.
2. **Staff** uploads one combined PDF of the class's handwritten answer sheets (`POST /api/bulk-jobs`).
3. The backend calls the AI service's `/ocr` endpoint, which:
   - reads PDFs with an embedded text layer directly (fast + exact), and
   - runs **TrOCR** on scanned/handwritten pages, preserving reading order.
4. The backend **groups pages by student** using roll-number detection (only enrolled students are auto-matched; uncertain rolls are flagged, never guessed).
5. Each page is **split at its question markers** (`Q1.`, `Q2.`, …) so a page that answers several questions feeds each one.
6. Answers are written to the `answers` table; the AI scores each answer via `/evaluate/text` (SBERT + rubric) or `/evaluate/code`.
7. AI results are stored as **suggestions only** in `ai_evaluations`.
8. **Teacher** reviews in the Evaluation Workspace, adjusts marks/rubric/feedback, and approves. Only after approval can results be **published** to students.
9. Uncertain pages/rolls appear in **Manual Corrections**, where they can be fixed and the job **Re-run** — stale/incorrect exceptions are cleared automatically on re-run.

---

## API overview

All routes are under `/api` and (unless noted) require `Authorization: Bearer <token>`.

| Area | Endpoints |
| --- | --- |
| **Auth** | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `POST /auth/logout`, `POST /auth/forgot-password` |
| **Assessments** | `GET/POST /assessments`, `GET/PUT /assessments/:id`, `POST /assessments/:id/publish`, `POST /assessments/:id/archive`, `…/enroll`, `…/enrollments` |
| **Questions** | `/questions` (CRUD, rubric, test cases) |
| **Submissions** | `/submissions`, `/assessments/:id/submissions` |
| **Evaluations** | `/evaluations` (AI suggestion, teacher review/approve) |
| **Results** | `/results`, `/students/:id/results` (student-facing, leak-safe) |
| **Bulk offline** | `GET/POST /bulk-jobs`, `GET /bulk-jobs/current`, `GET /bulk-jobs/overview`, `POST /bulk-jobs/:id/process` · `/regroup` · `/assign-pages`, `GET /bulk-jobs/exceptions`, `POST /bulk-jobs/exceptions/:id/resolve` |
| **Files** | `GET /files/:id`, `GET /bulk-jobs/pages/:pageId/image` (JWT-guarded streaming) |
| **Admin** | `GET/POST/PUT/DELETE /admin/users`, `/admin/subjects`, `GET /admin/overview` |

**AI service endpoints:** `GET /health`, `POST /ocr`, `POST /evaluate/text`, `POST /evaluate/code`.

---

## Testing

**Backend** (Node's built-in test runner):

```bash
cd backend
npm test              # full suite
npm run test:unit     # pure unit tests (grouping, mapping, roll parsing)
npm run test:api      # HTTP/API tests
npm run test:workflow
npm run test:regression
```

**Frontend** (static type-check + lint):

```bash
cd frontend
npx tsc --noEmit
npm run lint
```

The AI service does not require a test runner to run, but you can sanity-check it with
`curl http://localhost:8000/health`.

---

## Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| `[Errno 10048]` on AI service start | Port 8000 already in use (often a zombie `uvicorn`) — stop the old process and restart. |
| Bulk PDF stuck / `Failed` with 0 pages | The AI service was slow or down. Ensure `ai-service` is healthy (`/health`), then re-run the job. Scanned PDFs (no text layer) are much slower because of TrOCR. |
| `Failed to initialize NumPy: _ARRAY_API not found` | NumPy 2.x is incompatible with the pinned PyTorch. Install `numpy<2` (`pip install "numpy<2"`). |
| Student can't see an assessment | Students only see assessments they are **enrolled** in (`assessment_enrollments`), and results only after **publication**. |
| AI scores missing | Check `GET http://localhost:8000/health` — the model may have failed to load; the backend returns `AI_UNAVAILABLE`. |
| Assessment page shows stale Failed/Processing | The job detail page loads once; refresh it or click **Re-run OCR** to re-read the latest server state. |
| CORS error in the browser | Make sure `FRONTEND_URL` in `backend/.env` matches the URL the frontend is served from. |

---

## Notes on data safety

- AI output is always a **suggestion**; publishing AI-only marks without teacher approval is prevented by the backend.
- Model answers, rubrics, expected concepts, keywords and AI scores are stripped from all student-facing responses until an assessment is approved/published.
- Uploaded scan images/PDFs are streamed through JWT-guarded backend routes, never exposed as public file paths.
- Student sessions are validated against `/auth/me` on refresh; `localStorage` alone is never trusted.
