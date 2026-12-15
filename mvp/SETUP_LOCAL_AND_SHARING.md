# Menjalankan Mood Station di laptop lain

Panduan ini ditujukan untuk teman yang menerima source code dan ingin menjalankan aplikasi secara lokal.

## 1. Folder yang harus dibagikan

Pertahankan struktur berikut. Folder `database` wajib berada sejajar dengan folder `mvp`.

```text
MoodStation/
├── database/
│   ├── migrations/
│   ├── README.md
│   ├── schema.sql
│   └── seed.sql
└── mvp/
    ├── apps/
    ├── scripts/
    ├── .env.example
    ├── .gitignore
    ├── package.json
    ├── package-lock.json
    ├── README.md
    ├── SETUP_LOCAL_AND_SHARING.md
    └── tsconfig.base.json
```

Folder `docs` boleh ikut jika teman juga membutuhkan dokumentasi TA, tetapi tidak diperlukan untuk menjalankan website.

Jangan bagikan atau masukkan ke Git:

- `mvp/.env`, karena berisi password database dan JWT secret lokal;
- `mvp/node_modules`, karena akan dibuat ulang oleh `npm ci`;
- folder `dist`, `dist-tools`, `.taste-skill`, `qa-screenshots`, dan `backups`;
- dump database, password pengguna, atau file backup produksi tanpa persetujuan pemilik data.

Cara paling aman adalah membagikan repository Git private. Jika memakai ZIP, masukkan hanya folder dan file pada struktur di atas.

## 2. Perangkat lunak yang dibutuhkan

Untuk mode demo tanpa database:

- Node.js 22 LTS;
- npm yang terpasang bersama Node.js;
- browser modern.

Tambahan untuk mode database permanen:

- MySQL Community Server 8.0.16 atau lebih baru; MySQL 8.4 LTS direkomendasikan;
- MySQL Workbench bersifat opsional.

Sakila dan World Database tidak dibutuhkan.

Periksa instalasi:

```powershell
node --version
npm.cmd --version
mysql --version
```

## 3. Cara tercepat: mode demo

Mode ini cocok untuk melihat UI dan menguji alur. Data kembali ke kondisi awal setiap API direstart.

```powershell
Set-Location "C:\lokasi\MoodStation\mvp"
Copy-Item .env.example .env
npm.cmd ci --legacy-peer-deps
npm.cmd run dev
```

Pastikan `.env` menggunakan nilai berikut:

```dotenv
PORT=4000
WEB_ORIGIN=http://127.0.0.1:5173
JWT_SECRET=ganti-dengan-rangkaian-acak-minimal-32-karakter
DB_MODE=memory
MYSQL_URL=mysql://root:password@127.0.0.1:3306/mood_station_reporting
```

Buka `http://127.0.0.1:5173`.

Akun demo lokal:

| Role | Email | Password |
| --- | --- | --- |
| Staff | `staff@moodstation.local` | `Staff123!` |
| Management | `management@moodstation.local` | `Manage123!` |

Akun demo tidak boleh digunakan saat hosting produksi.

## 4. Mode MySQL permanen

### 4.1 Buat database dan user aplikasi

Jalankan melalui MySQL Workbench atau MySQL CLI sebagai administrator. Gunakan password baru milik laptop tersebut.

```sql
CREATE DATABASE IF NOT EXISTS mood_station_reporting
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'mood_station_app'@'127.0.0.1'
  IDENTIFIED BY 'GANTI_PASSWORD_DATABASE';

ALTER USER 'mood_station_app'@'127.0.0.1'
  IDENTIFIED BY 'GANTI_PASSWORD_DATABASE';

GRANT ALL PRIVILEGES ON mood_station_reporting.*
  TO 'mood_station_app'@'127.0.0.1';

FLUSH PRIVILEGES;
```

### 4.2 Buat environment lokal

```powershell
Set-Location "C:\lokasi\MoodStation\mvp"
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Salin hasil perintah terakhir sebagai `JWT_SECRET`, lalu ubah `.env`:

```dotenv
PORT=4000
WEB_ORIGIN=http://127.0.0.1:5173
JWT_SECRET=HASIL_RANDOM_YANG_BARU
DB_MODE=mysql
MYSQL_URL=mysql://mood_station_app:GANTI_PASSWORD_DATABASE@127.0.0.1:3306/mood_station_reporting
```

Jika password database mengandung karakter URL seperti `@`, `:`, `/`, `#`, atau `%`, encode password tersebut sebelum dimasukkan ke `MYSQL_URL`.

### 4.3 Instal dependency, migration, dan seed

```powershell
npm.cmd ci --legacy-peer-deps
npm.cmd run db:setup -w @moodstation/api
```

Migration mengisi master resmi 28 menu, 49 inventory, serta arsip dua laporan kertas mitra. Tidak perlu mengimpor gambar laporan secara manual.

### 4.4 Buat akun Management dan Staff

Contoh berikut membuat satu akun Management dan satu akun Staff. Ganti email sesuai kebutuhan.

```powershell
$env:PROVISION_NAME='Management Mood Station'
$env:PROVISION_EMAIL='management@moodstation.local'
$env:PROVISION_ROLE='MANAGEMENT'
$env:PROVISION_PASSWORD=''
npm.cmd run db:provision -w @moodstation/api

$env:PROVISION_NAME='Staff Mood Station'
$env:PROVISION_EMAIL='staff@moodstation.local'
$env:PROVISION_ROLE='STAFF'
$env:PROVISION_PASSWORD=''
npm.cmd run db:provision -w @moodstation/api

Remove-Item Env:PROVISION_NAME,Env:PROVISION_EMAIL,Env:PROVISION_ROLE,Env:PROVISION_PASSWORD
```

Catat password sementara yang ditampilkan satu kali. Kedua pengguna wajib mengganti password saat login pertama.

### 4.5 Jalankan aplikasi

Untuk development:

```powershell
npm.cmd run dev
```

Untuk memeriksa build seperti produksi:

```powershell
npm.cmd run build
npm.cmd run preview:local
```

Alamat lokal:

- Website: `http://127.0.0.1:5173`
- API: `http://127.0.0.1:4000`
- Health check: `http://127.0.0.1:4000/api/health`

## 5. Pemeriksaan sebelum dibagikan

Jalankan dari folder `mvp`:

```powershell
npm.cmd run typecheck
npm.cmd run test:e2e
npm.cmd run build
```

Ketiga perintah harus selesai tanpa error.

## 6. Masalah yang sering terjadi

### `npm` tidak dikenali

Instal Node.js 22 LTS, tutup terminal, lalu buka PowerShell baru.

### Port 4000 atau 5173 sudah digunakan

Tutup proses lama atau ubah `PORT`. Jika port web diubah, sesuaikan juga `WEB_ORIGIN` dan proxy Vite.

### `MYSQL_URL wajib diisi`

Pastikan file bernama tepat `.env`, berada di folder `mvp`, dan `DB_MODE=mysql` hanya digunakan setelah MySQL siap.

### `Access denied for user`

Periksa username, password, host `127.0.0.1`, dan grant user database. Jangan memakai password `.env` dari laptop orang lain.

### `database/schema.sql tidak ditemukan`

Folder `database` tidak ikut dibagikan atau posisinya tidak sejajar dengan `mvp`. Kembalikan struktur seperti pada bagian pertama.

### Halaman terbuka tetapi request API gagal

Pastikan terminal menampilkan API pada port 4000 dan web pada port 5173. Periksa juga bahwa `WEB_ORIGIN` sama persis dengan URL website.

## 7. Catatan hosting

Arsitektur saat ini terdiri dari tiga bagian:

1. React/Vite frontend;
2. Express API;
3. MySQL database.

Vercel cocok untuk frontend Vite, tetapi repository ini belum dapat dipasang seluruhnya ke Vercel tanpa konfigurasi deployment tambahan. API masih berupa proses Express jangka panjang dan database harus disediakan terpisah.

Pilihan gratis untuk demo/TA:

- frontend: Vercel;
- API: Koyeb Free atau Render Free;
- database MySQL: Oracle MySQL HeatWave Always Free.

Vercel Hobby hanya ditujukan untuk penggunaan personal/nonkomersial. Paket gratis tersebut sesuai untuk demo TA pribadi, bukan untuk website operasional komersial milik cafe.

Keterbatasan layanan gratis harus diterima: instance API dapat tidur saat tidak aktif, cold start dapat memperlambat request pertama, region gratis mungkin jauh dari Indonesia, dan tidak ada jaminan ketersediaan untuk operasional cafe 24 jam.

Sebelum deployment, proyek masih perlu:

- membuat API bind ke `0.0.0.0` saat hosting;
- menambahkan konfigurasi Vercel SPA dan rewrite `/api` ke URL backend;
- mengatur `WEB_ORIGIN`, `JWT_SECRET`, `DB_MODE`, dan `MYSQL_URL` sebagai secret pada dashboard hosting;
- mengaktifkan koneksi TLS MySQL cloud;
- menjalankan migration, seed, provisioning, backup, dan smoke test pada database cloud;
- memastikan akun demo tidak digunakan.

Untuk penggunaan mitra sungguhan, gunakan layanan berbayar kecil yang tidak tidur dan memiliki backup. Hosting gratis lebih tepat untuk presentasi, uji mitra, atau validasi TA.
