# Saga

Saga adalah aplikasi pengelolaan data CRUD generik. Administrator membuat
Mapping Workspace beserta definisi field-nya, lalu pengguna mengelola record melalui
form dan tabel yang dibuat secara dinamis. Data disimpan di MySQL dan dapat
diekspor untuk kebutuhan pipeline berikutnya.

## Teknologi

- Backend: FastAPI, SQLAlchemy, Alembic, MySQL, dan JWT authentication.
- Frontend: React, TypeScript, dan Vite; production build disajikan oleh Nginx.
- Runtime lokal: Docker Compose di Ubuntu WSL.

## Menjalankan Saga di WSL

Jalankan perintah berikut dari terminal Ubuntu WSL:

```bash
cd "/mnt/c/Users/<windows-username>/Documents/Work/GTech - Data Moderization/crud-app"
cp .env.example .env
docker compose up -d --build
docker compose ps
```

Buka layanan berikut dari browser Windows:

| Layanan | Alamat |
|---|---|
| Saga | http://localhost:8080 |
| API documentation | http://localhost:8000/docs |
| Health check | http://localhost:8000/health |

### Login awal

| Field | Nilai default |
|---|---|
| Username | `admin@saga.com` |
| Password | `admin123` |

Ganti password admin dan `JWT_SECRET_KEY` sebelum aplikasi digunakan di luar
lingkungan development lokal.

### Perintah Docker sehari-hari

Jalankan dari root repository:

| Tujuan | Perintah |
|---|---|
| Melihat status | `docker compose ps` |
| Menyalakan container | `docker compose start` |
| Menghentikan tanpa menghapus | `docker compose stop` |
| Build dan menjalankan | `docker compose up -d --build` |
| Melihat log backend | `docker compose logs -f backend` |
| Menghapus container, mempertahankan database | `docker compose down` |

Jangan menjalankan `docker compose down -v` jika data MySQL masih diperlukan,
karena opsi `-v` menghapus volume database.

## Catatan deployment

Sebelum deployment, pastikan file `.env` sudah tersedia dan nilainya sesuai
dengan environment tujuan. Gunakan `.env.example` sebagai referensi dan jangan
commit file `.env` yang berisi password atau secret.

Untuk build dan menjalankan seluruh service:

```bash
docker compose up -d --build
```

Jika perubahan hanya ada pada frontend, build lalu recreate frontend tanpa
me-restart backend dan database:

```bash
docker compose build frontend
docker compose up -d --no-deps --force-recreate frontend
```

Periksa status container dan proses startup backend:

```bash
docker compose ps
docker compose logs --tail=100 backend
```

Backend yang berhasil dijalankan akan menyelesaikan migration dan seed sebelum
menjalankan Uvicorn. Log akhirnya kurang lebih seperti berikut:

```text
Running database migrations...
Seeding initial data...
Seed complete
Starting server...
Application startup complete.
```

Migration dan seed dijalankan otomatis oleh `backend/entrypoint.sh`. Seed aman
dijalankan ulang dan tidak membuat data awal yang sama secara berulang. Untuk
deployment selain development lokal, ganti default password admin,
`JWT_SECRET_KEY`, serta seluruh kredensial database.

## Catatan perubahan nama database

Default database, user MySQL, dan password development berubah dari nama aplikasi
lama menjadi `saga`. Volume MySQL yang dibuat sebelum perubahan nama tidak akan
otomatis membuat database dan user baru.

Jika database lokal belum berisi data penting, lakukan reset satu kali:

```bash
docker compose down -v
cp .env.example .env
docker compose up -d --build
```

Jika database lama berisi data penting, buat backup terlebih dahulu dan jangan
hapus volume.

## Data awal

Saat backend dijalankan, migration dan `seed.py` berjalan otomatis. Seed membuat:

- Company `Saga HQ` dan division `Data & Analytics`.
- Superuser `admin@saga.com`.
- Akun contoh untuk pengujian role.
- Mapping Workspace `Referral Staff` dan delapan definisi field-nya.

Seed tidak membuat record Referral Staff. Isi tabel record tetap kosong sampai
pengguna membuat atau mengimpor data.

## Role dan akses

| Role | Akses utama |
|---|---|
| `superuser` | Mengelola seluruh company, division, user, Mapping Workspace, dan record. |
| `company_admin` | Mengelola division dan user dalam company-nya. |
| `division_admin` | Mengelola user dan Mapping Workspace dalam division-nya. |
| `member` | Melihat dan mengelola record dalam division-nya. |

Backend tetap menjadi sumber utama pemeriksaan permission. Pembatasan menu di
frontend hanya membantu tampilan dan bukan pengganti validasi backend.

## Struktur repository

```text
crud-app/
  backend/
    app/
      core/       authentication, security, dan dependency FastAPI
      crud/       operasi database
      models/     model tabel SQLAlchemy
      routers/    endpoint HTTP/API
      schemas/    request, response, dan validasi Pydantic
    alembic/      migration database
    tests/        automated test backend
    seed.py       data awal development
  frontend/
    src/
      api/        komunikasi dengan backend
      components/ komponen UI yang dapat digunakan ulang
      context/    state global authentication
      pages/      satu file untuk setiap halaman utama
      types/      tipe data TypeScript
      App.tsx     route URL dan pembatasan halaman berdasarkan role
  docker-compose.yml
```

Untuk ukuran Saga sekarang, struktur ini sengaja dibuat sederhana. Halaman baru
diletakkan di `frontend/src/pages`, komponen yang digunakan ulang diletakkan di
`frontend/src/components`, dan fungsi pemanggilan backend diletakkan di
`frontend/src/api`.

## Development tanpa Docker

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
python seed.py
uvicorn app.main:app --reload
```

Menjalankan test backend:

```bash
pytest -q
```

Test backend memeriksa login, permission role, pembuatan Mapping Workspace, definisi
field, CRUD record, soft delete, dan validasi data dinamis.

## Standar URL dan API

Saga menggunakan istilah **Mapping Workspace** pada halaman pengguna dan kontrak
API. Endpoint utama menggunakan prefix berikut:

```text
GET    /mapping-workspaces
POST   /mapping-workspaces
GET    /mapping-workspaces/{slug}
POST   /mapping-workspaces/{slug}/fields
GET    /mapping-workspaces/{slug}/records
POST   /mapping-workspaces/{slug}/records
GET    /mapping-workspaces/{slug}/export
```

Nama class dan tabel internal `BusinessCase` tetap dipertahankan untuk menjaga
kompatibilitas database. Istilah tersebut tidak digunakan sebagai URL publik.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Pemeriksaan frontend:

```bash
npm run lint
npm run build
```

Vite meneruskan request `/api` ke backend lokal pada port `8000`.

## Mengakses MySQL dari DBeaver

Gunakan koneksi MySQL berikut untuk konfigurasi development default:

```text
Host: localhost
Port: 3306
Database: saga
Username: saga
Password: saga
```

Untuk MySQL 8 lokal, jika DBeaver menampilkan `Public Key Retrieval is not
allowed`, tambahkan driver property `allowPublicKeyRetrieval=true`. SSL boleh
dinonaktifkan hanya untuk lingkungan lokal.
