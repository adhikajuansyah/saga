# Prompt: Build "Saga" — Generic CRUD Data Management Platform

## Context

This is a new, standalone project — do not reuse or depend on any existing repo. The background: a data team currently manages several "business case" datasets (e.g. a staff referral rewards program) via a manual Excel-upload workflow — business users fill Excel files, the data team cleans/transforms them, then loads the result into a Cloudera/Impala data warehouse for reporting. This is error-prone and slow.

Saga replaces that workflow: business users maintain data directly through a web CRUD UI, backed by MySQL. The data team then queries MySQL directly (or via an export endpoint) to feed the existing Cloudera pipeline — no Excel/SFTP step needed going forward.

Build a web application called **"Saga"** — a generic data management platform that replaces an Excel-upload workflow. Business users will directly create, read, update, and delete (CRUD) operational records through a web UI, instead of submitting Excel files for a data team to clean and load into a warehouse. The data team will query the underlying MySQL database directly for extraction into the downstream warehouse (Cloudera/Impala).

## Core concept: Business Cases (BUs)

The system must support multiple "business cases" (BUs) with **dynamic, admin-defined schemas** — not hardcoded per BU. Admins can create a new BU and define its fields (name, data type, required/optional, validation rules, dropdown options, etc.) without code changes. Each BU then gets its own data-entry UI and CRUD table generated from that schema.

## First BU to seed: "Referral Staff"

Fields:
- `phone_number` (string, optional)
- `store_code` (string, required)
- `concept_code` (string, required)
- `mapping_group` (string, required, dropdown: FASHION / TRAVEL SAMSONITE / MAA)
- `staff_name` (string, required)
- `referral_code` (string, required, unique, max 7 chars, alphanumeric uppercase only)
- `start_date` (date)
- `end_date` (date)

## Tech stack

- Backend: Python, FastAPI, SQLAlchemy, MySQL (pymysql), Alembic for migrations
- Frontend: React (or simple server-rendered with Jinja2 + HTMX if simpler is preferred — pick one)
- Auth: user login with roles (`superuser`, `company_admin`, `division_admin`, `member`)

## Data model

- `business_cases` table: id, name, slug, description, created_at
- `field_definitions` table: id, business_case_id, field_name, field_label, field_type (text/number/date/dropdown/etc.), is_required, validation_rule, options (JSON for dropdowns), display_order
- `records` table: id, business_case_id, data (JSON column holding field values per the BU's schema), created_by, created_at, updated_at, updated_by
- Apply DQC-style validation rules at the field-definition level (e.g. regex pattern, max length, uppercase-only) so each BU can enforce its own rules (e.g. referral_code rules)

## Features

- Admin panel: create/edit BUs and their field schemas
- Per-BU CRUD UI: dynamically rendered form (create/edit) and table (list/search/filter/paginate) based on the BU's field definitions
- Inline validation based on field_definitions rules (required, regex, uniqueness)
- Audit trail: track who created/edited each record and when
- Export endpoint/view per BU (CSV or direct read-only DB view) for the data team to pull clean data for the Cloudera pipeline
- Soft-delete records (don't hard-delete, mark as inactive) so history is preserved

## Deployment: Docker

- Containerize the whole stack with Docker Compose:
  - `backend` service (FastAPI + Uvicorn/Gunicorn)
  - `frontend` service (build + serve via Nginx, or dev server depending on stack chosen)
  - `db` service (MySQL with a named volume for data persistence)
  - Optional `adminer` or `phpmyadmin` service for easy DB inspection
- Provide a `Dockerfile` for backend and frontend, plus a root `docker-compose.yml`
- Use environment variables (`.env`) for DB credentials, ports, and API URLs — no hardcoded secrets in images
- Run Alembic migrations and the seed script automatically on first container startup (e.g. via an entrypoint script)
- Document a one-command startup: `docker compose up -d` should bring up a working app with the "Referral Staff" BU pre-seeded

## Project structure

```
saga/
  backend/
    app/
      main.py
      database.py
      models/        # business_case, field_definition, record, user
      schemas/        # Pydantic models, including dynamic validation builder
      crud/
      routers/        # business_cases, field_definitions, records, auth, export
    alembic/
    Dockerfile
    entrypoint.sh
    requirements.txt
    .env.example
  frontend/
    ...               # dynamic form renderer, dynamic table view, admin schema editor
    Dockerfile
  docker-compose.yml
  .env.example
  README.md
```

## Requirements

- Validation rules from `field_definitions` must be enforced both client-side (form) and server-side (API)
- Keep the implementation minimal — build the dynamic schema engine generically, but don't add features beyond CRUD + admin schema management + export
- Include a seed script that creates the "Referral Staff" BU with the field definitions listed above
- Include basic pytest coverage for CRUD + validation logic
- Ensure the whole stack runs locally with `docker compose up -d` and is reachable on configurable ports

## Open decisions — ask the user before starting

- **Project location**: where on disk should the `saga/` project be created?
- **Frontend stack**: React (separate SPA + Nginx container) vs. Jinja2 + HTMX (server-rendered, single container, simpler to build/maintain solo)?
