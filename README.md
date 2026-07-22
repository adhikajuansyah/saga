# hela

A generic CRUD data management platform that replaces manual Excel-upload
workflows for "business case" (BU) datasets. Admins define a BU's schema
(fields, types, validation rules), and business users manage records through
a dynamically generated web UI backed by MySQL. The data team can query MySQL
directly or use the per-BU CSV export endpoint to feed downstream pipelines
(e.g. Cloudera/Impala).

## Stack

- **Backend**: FastAPI, SQLAlchemy, MySQL (pymysql), Alembic, JWT auth
- **Frontend**: React + TypeScript (Vite), served via Nginx
- **Database**: MySQL 8, with an Adminer UI for inspection

## Quick start

```bash
cp .env.example .env
docker compose up -d --build
```

This will:
1. Start MySQL
2. Run Alembic migrations and seed initial data (admin user + "Referral Staff" BU) on the backend
3. Build and serve the React frontend via Nginx

Once running:

- Frontend: http://localhost:8080
- Backend API docs: http://localhost:8000/docs
- Adminer (DB UI): http://localhost:8081 (server: `db`, user/password from `.env`)

### Default login

- Username: `admin` (configurable via `SEED_ADMIN_USERNAME`)
- Password: `admin123` (configurable via `SEED_ADMIN_PASSWORD`)

**Change the admin password and `JWT_SECRET_KEY` before deploying anywhere
beyond local development.**

## Seeded data

The "Referral Staff" business case is created automatically with the
following fields:

| Field | Type | Required | Notes |
|---|---|---|---|
| phone_number | text | no | |
| store_code | text | yes | |
| concept_code | text | yes | |
| mapping_group | dropdown | yes | FASHION / TRAVEL SAMSONITE / MAA |
| staff_name | text | yes | |
| referral_code | text | yes | unique, max 7 chars, uppercase alphanumeric |
| start_date | date | no | |
| end_date | date | no | |

## Core concepts

- **Business Cases**: each represents a dataset/use case (e.g. "Referral Staff").
- **Field Definitions**: admin-defined schema per business case — field name,
  label, type (text/number/date/dropdown/checkbox), required flag, validation
  rules (regex, max length, uppercase, unique), and dropdown options.
- **Records**: the actual data rows for a business case, stored as JSON in
  the `records.data` column, validated against the business case's field
  definitions on create/update.
- **Soft delete**: records are never hard-deleted; `is_active` is set to
  `false` so history is preserved for the data team.
- **Export**: `GET /business-cases/{slug}/export` returns a CSV of active
  records with JSON fields flattened into columns.

## Roles

- **admin**: manage business cases and field definitions, plus everything editors can do
- **editor**: create/update/soft-delete records
- **viewer**: read-only access to records and exports

## Local development (without Docker)

### Backend

```bash
cd backend
python -m venv .venv
.venv/Scripts/activate   # or source .venv/bin/activate on Linux/macOS
pip install -r requirements.txt
cp .env.example .env       # adjust DATABASE_URL to a local MySQL or sqlite
alembic upgrade head
python seed.py
uvicorn app.main:app --reload
```

Run tests:

```bash
pytest
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The Vite dev server proxies `/api` to `http://localhost:8000` (see
`vite.config.ts`), so the backend must be running locally on port 8000.

## Project structure

```
hela/
  backend/      FastAPI app, Alembic migrations, seed script, pytest tests
  frontend/      React + TypeScript SPA
  docker-compose.yml
```
