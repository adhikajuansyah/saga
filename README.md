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

## Local setup — Windows, WSL, and Docker

This is the recommended setup for running Hela locally on Windows. Commands are labelled by the terminal they must be run in:

- **PowerShell**: Windows terminal.
- **Bash**: Ubuntu terminal inside WSL.

### 1. Install WSL and Ubuntu

Open **PowerShell as Administrator**, then run:

```powershell
wsl --install
```

This installs WSL 2 and Ubuntu by default. Restart Windows if prompted.

If WSL is already installed but Ubuntu is not yet available, run:

```powershell
wsl --install -d Ubuntu
```

Open **Ubuntu** from the Start Menu, or run the following in PowerShell:

```powershell
wsl -d Ubuntu
```

On the first launch, create a Linux username and password. Password characters are not displayed while typing; this is expected.

Verify the installation in PowerShell:

```powershell
wsl -l -v
```

Expected result: `Ubuntu` is listed and uses version `2`.

### 2. Install Docker Engine in Ubuntu

Run the following commands in the **Ubuntu/Bash** terminal.

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl gnupg lsb-release

sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
  | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(lsb_release -cs) stable" \
  | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt-get update
sudo apt-get install -y \
  docker-ce \
  docker-ce-cli \
  containerd.io \
  docker-buildx-plugin \
  docker-compose-plugin
```

> Do not use `mkdir -m 0755 -d /etc/apt/keyrings`; the `-d` option belongs to `install`, not `mkdir`.

Enable Docker commands without `sudo`:

```bash
sudo groupadd docker
sudo usermod -aG docker $USER
exit
```

Then restart the WSL session from **PowerShell** (this does not restart Windows):

```powershell
wsl --shutdown
wsl -d Ubuntu
```

Back in Ubuntu, verify that the `docker` group is present and test Docker:

```bash
groups
docker --version
docker compose version
docker run hello-world
```

If `groups` contains `docker` and `hello-world` succeeds, Docker is ready.

### 3. Get the Hela source code

From Ubuntu, Windows files are available under `/mnt/c`. If the repository was already cloned in Windows, go to its folder, for example:

```bash
cd /mnt/c/Users/<windows-username>/Documents/Work/hela
```

Or clone the repository directly from Ubuntu:

```bash
git clone <repository-url> hela
cd hela
```

### 4. Configure and start Hela

From the repository root:

```bash
cp .env.example .env
docker compose up -d --build
```

This will:

1. Start MySQL.
2. Run Alembic migrations and seed initial data (admin user and the `Referral Staff` business case).
3. Build and serve the React frontend through Nginx.

Check that all containers are running:

```bash
docker compose ps
```

Once running, open the following in a Windows browser:

| Service | URL |
|---|---|
| Hela frontend | http://localhost:8080 |
| Backend API docs | http://localhost:8000/docs |
| Adminer (DB UI) | http://localhost:8081 |

For Adminer, use `db` as the server and the database user/password from `.env`.

### Default login

| Field | Default value |
|---|---|
| Username | `admin` (`SEED_ADMIN_USERNAME`) |
| Password | `admin123` (`SEED_ADMIN_PASSWORD`) |

**Change the admin password and `JWT_SECRET_KEY` before deploying anywhere beyond local development.**

### Daily commands

#### Exit and re-enter Ubuntu

Exit Ubuntu:

```bash
exit
```

Open Ubuntu again from **PowerShell**:

```powershell
wsl -d Ubuntu
```

#### Manage Hela containers

Run these from the Hela repository root:

| Action | Command |
|---|---|
| Check status | `docker compose ps` |
| Start | `docker compose up -d` |
| Rebuild and start | `docker compose up -d --build` |
| Stop and remove project containers | `docker compose down` |
| Restart containers | `docker compose restart` |
| Follow logs | `docker compose logs -f` |

#### Pull the latest code

First check that there are no uncommitted local changes:

```bash
git status
git branch --show-current
```

Then pull the active branch. For example, if the branch is `main`:

```bash
git pull --ff-only origin main
docker compose up -d --build
docker compose ps
```

Replace `main` with the active branch name. If `git status` shows local changes, commit or stash them before pulling to avoid conflicts.

### Troubleshooting

See container logs when the frontend or API cannot be opened:

```bash
docker compose logs -f
```

Press `Ctrl + C` to stop following logs; the containers continue running.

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
