# Mood Station Cafe Reporting

MVP website operasional untuk pencatatan laporan penjualan dan inventory per shift di Mood Station Cafe. Staff mengisi laporan pada akhir shift, sedangkan Management menerima ringkasan harian dan bulanan.

## Teknologi

- Frontend: React, TypeScript, dan Vite
- Backend: Express dan TypeScript
- Database: MySQL 8

## Menjalankan secara lokal

```powershell
cd mvp
Copy-Item .env.example .env
npm ci --legacy-peer-deps
npm run dev
```

Sebelum menjalankan aplikasi, buat database MySQL dan sesuaikan kredensial pada `.env`. Panduan lengkap tersedia di [mvp/SETUP_LOCAL_AND_SHARING.md](mvp/SETUP_LOCAL_AND_SHARING.md).

> File `.env` sengaja tidak disimpan di Git. Setiap komputer harus membuat `.env` sendiri dari `.env.example`.
