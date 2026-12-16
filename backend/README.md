# Backend Lumajang Tangguh — Spring Boot + PostgreSQL

REST API backend untuk aplikasi **Lumajang Tangguh** (frontend Angular di root project).
Dibuat dengan **Spring Boot 3.5**, **Spring Data JPA**, dan **PostgreSQL**.

---

## 1. Persiapan

- **Java 21** (atau lebih baru; sudah diuji di JDK 25)
- **Maven 3.9+**
- **PostgreSQL** (sudah diuji di PostgreSQL 15)

## 2. Membuat database PostgreSQL

Masuk ke `psql` sebagai superuser (mis. `postgres`), lalu jalankan:

```sql
CREATE DATABASE lumajang_tangguh;
```

Opsional — buat user khusus (lebih aman daripada memakai `postgres`):

```sql
CREATE USER lumajang WITH PASSWORD 'ganti-password-ini';
GRANT ALL PRIVILEGES ON DATABASE lumajang_tangguh TO lumajang;
```

> Di PostgreSQL 15+, user non-superuser juga perlu hak di schema `public`.
> Jika database dibuat oleh user `lumajang`, user tersebut sudah jadi pemilik
> database; atau jalankan `GRANT ALL ON SCHEMA public TO lumajang;`
> di dalam database `lumajang_tangguh`.

## 3. Konfigurasi koneksi

Backend membaca konfigurasi dari **environment variable**; nilai bawaan ada di
`src/main/resources/application.properties`. Lihat contoh di `.env.example`.

| Variable | Bawaan | Keterangan |
|---|---|---|
| `DB_URL` | `jdbc:postgresql://localhost:5432/lumajang_tangguh` | URL JDBC PostgreSQL |
| `DB_USERNAME` | `postgres` | Username PostgreSQL |
| `DB_PASSWORD` | `postgres` | Password PostgreSQL |
| `SERVER_PORT` | `8080` | Port HTTP backend |
| `JPA_DDL_AUTO` | `update` | `update` membuat tabel otomatis; production disarankan `validate` + migration (Flyway/Liquibase) |
| `APP_SEED_DEMO_DATA` | `true` | Isi contoh laporan ketika tabel kosong |
| `APP_CORS_ALLOWED_ORIGINS` | `*` | Origin frontend; pisahkan koma. Contoh `http://localhost:4200,http://127.0.0.1:4200` |

### Contoh — Windows PowerShell

```powershell
$env:DB_URL      = "jdbc:postgresql://localhost:5432/lumajang_tangguh"
$env:DB_USERNAME = "postgres"
$env:DB_PASSWORD = "password_anda"
$env:APP_CORS_ALLOWED_ORIGINS = "http://localhost:4200"

cd backend
mvn spring-boot:run
```

### Contoh — Bash / Zsh

```bash
export DB_URL="jdbc:postgresql://localhost:5432/lumajang_tangguh"
export DB_USERNAME="postgres"
export DB_PASSWORD="password_anda"
export APP_CORS_ALLOWED_ORIGINS="http://localhost:4200"

cd backend
mvn spring-boot:run
```

### Jalankan sebagai JAR

```bash
mvn clean package -DskipTests
java -jar target/lumajang-tangguh-backend-0.0.1-SNAPSHOT.jar
```

## 4. Schema database

Saat `JPA_DDL_AUTO=update`, Hibernate membuat tabel `reports` otomatis saat
aplikasi mulai, beserta index. Kolom utama:

- `id`, `ticket` (unik), `title`, `category`, `kecamatan`, `description`
- `report_date`, `time_label`, `lat`, `lng`
- `status` (`MENUNGGU` / `DIPROSES` / `SELESAI` / `DITOLAK`;
  JSON memakai label `Menunggu` / `Diproses` / `Selesai` / `Ditolak`)
- `note`, `photo_url`, `reporter_name`, `reporter_email`
- `created_at`, `updated_at`

## 5. API

Base URL: `http://localhost:8080`

| Method | Endpoint | Keterangan |
|---|---|---|
| `GET` | `/api/health` | Status server + koneksi database |
| `GET` | `/api/reports` | Daftar laporan; filter `?status=` `?category=` `?kecamatan=` `?q=` |
| `GET` | `/api/reports/stats` | Statistik total + per status/kategori/kecamatan |
| `GET` | `/api/reports/{ticket}` | Detail laporan per nomor tiket |
| `GET` | `/api/reports/by-id/{id}` | Detail laporan per id |
| `POST` | `/api/reports` | Buat laporan baru |
| `PATCH` | `/api/reports/{ticket}/status` | Ubah status + catatan `{"status":"Diproses","note":"..."}` |
| `DELETE` | `/api/reports/{ticket}` | Hapus laporan per tiket |
| `DELETE` | `/api/reports/by-id/{id}` | Hapus laporan per id |

Contoh `POST /api/reports`:

```json
{
  "title": "Banjir di bantaran sungai",
  "category": "Banjir",
  "kecamatan": "Pasirian",
  "description": "Air sungai meluap setelah hujan deras.",
  "date": "2026-12-09",
  "lat": -8.2057,
  "lng": 113.1118,
  "photoUrl": null,
  "reporterName": "Budi",
  "reporterEmail": "budi@mail.com"
}
```

## 6. Tes

```bash
mvn test
```

Tes tidak butuh PostgreSQL; memakai database in-memory **H2** (profile `test`,
lihat `src/test/resources/application-test.properties`).

## 7. Menghubungkan frontend Angular

Frontend root project sudah memanggil `http://<hostname>:8080/api/reports`.
Pastikan backend berjalan di port **8080**, lalu di root project:

```bash
npm start        # ng serve → http://localhost:4200
```

Bila frontend dan backend berbeda origin, set `APP_CORS_ALLOWED_ORIGINS`
(atau `app.cors.allowed-origins`) mis. `http://localhost:4200`.
