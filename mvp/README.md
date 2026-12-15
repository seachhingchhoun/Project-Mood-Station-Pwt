# Mood Station Reporting MVP

Vertical slice aplikasi laporan penjualan dan inventory akhir shift Mood Station Cafe.

## Fitur sampai checkpoint 9

- login untuk role `STAFF` dan `MANAGEMENT` tanpa self-registration;
- dashboard Staff berfokus pada satu tugas shift, dengan jadwal lain dan riwayat sebagai rincian;
- deteksi shift otomatis berdasarkan waktu server Asia/Jakarta;
- draft dapat diisi saat shift aktif dan terkirim otomatis dengan isi terakhirnya begitu shift berakhir; koreksi setelah itu lewat "buka kembali" oleh Management;
- submit dibuka 30 menit sebelum shift selesai;
- staff pertama yang membuka laporan menjadi satu-satunya `submitted_by`;
- qty penjualan wajib bilangan bulat pada UI, API, domain, dan database;
- satu laporan gabungan penjualan dan inventory per shift;
- input qty penjualan seluruh menu dimulai dari `0`, kemudian staff hanya mengubah menu yang terjual;
- input inventory staff hanya stok keluar; stok awal berasal dari database dan stok akhir dihitung sistem;
- perhitungan harga, komisi, dan expected ending stock dilakukan backend;
- penyimpanan draft dan submit langsung ke status `RECORDED`;
- flag historis dan low stock tanpa approval Management;
- dashboard Management dengan tiga angka inti, status laporan shift, serta tab rekap bulanan; catatan dan rincian harian dibuka sesuai kebutuhan;
- daftar stok keluar dengan pencarian serta filter kategori/status yang awalnya `Semua`;
- master data Management untuk akun, shift, menu, dan inventory;
- password sementara otomatis untuk akun baru, ditampilkan satu kali, dan wajib diganti pada login pertama;
- pencatatan pembelian yang langsung menghasilkan stock movement masuk;
- stock adjustment positif/negatif, validasi stok tidak boleh minus, dan reversal tanpa menghapus histori;
- posisi stok berdasarkan checkpoint laporan fisik terakhir ditambah movement setelah checkpoint;
- master resmi hasil transkripsi laporan mitra: 28 menu aktif dan 49 inventory aktif;
- dua laporan kertas mitra diarsipkan sebagai laporan historis dengan snapshot, variance flag, dan audit import;
- reopen laporan recorded dengan alasan wajib dan pengembalian koreksi kepada submitted by semula;
- pengalihan penanggung jawab laporan `DRAFT` atau `REOPENED` oleh Management dengan alasan wajib;
- reset password akun lain oleh Management dengan password sementara yang ditampilkan satu kali;
- stok keluar melebihi stok sistem dicatat apa adanya, stok akhir menjadi 0, dan laporan ditandai `CRITICAL`;
- prakiraan penjualan minuman bulanan (Single Exponential Smoothing) pada dashboard Management;
- riwayat laporan berdasarkan hak akses; dan
- tampilan responsif desktop serta mobile.

## Menjalankan aplikasi

Panduan lengkap untuk membagikan source code, setup laptop lain, mode demo, dan MySQL tersedia di [`SETUP_LOCAL_AND_SHARING.md`](SETUP_LOCAL_AND_SHARING.md).

Prasyarat: Node.js 22 atau versi LTS yang kompatibel.

```powershell
npm.cmd install --legacy-peer-deps
npm.cmd run build
npm.cmd run preview:local
```

Web berjalan di `http://127.0.0.1:5173` dan API di `http://127.0.0.1:4000` apabila port tersedia.

## Akun demo lokal

| Role | Email | Password |
| --- | --- | --- |
| Staff | `staff@moodstation.local` | `Staff123!` |
| Management | `management@moodstation.local` | `Manage123!` |

Akun di atas hanya untuk validasi lokal dan tidak boleh digunakan pada produksi.

## Aturan input sesuai shift

- Staff tidak memilih tanggal atau shift secara manual.
- Sistem menggunakan waktu server `Asia/Jakarta` sebagai sumber kebenaran.
- Full Time: Shift Pagi 08.00–17.00 dan Shift Malam 16.00–00.00.
- Limited Hour: Shift 1 00.00–04.00 dan Shift 2 04.00–08.00.
- Shift Pagi dan Malam tumpang tindih pukul 16.00–17.00. Keduanya dapat diisi pada jam itu, dan stok awal draft mengikuti stok sistem terbaru sampai laporan dikirim.
- Shift malam menggunakan tanggal saat shift dimulai sebagai tanggal operasional.
- Draft dapat diisi selama shift aktif.
- Submit tersedia sejak 30 menit sebelum shift berakhir sampai jam selesai shift. Tidak ada masa tenggang.
- Begitu shift berakhir, draft yang belum dikirim direkam otomatis dengan isi terakhir yang tersimpan dan ditandai `AUTO_SUBMITTED`. Staff tidak dapat mengubahnya lagi.
- Shift yang tidak dibuka siapa pun mendapat laporan kosong milik akun `Sistem` (tanpa login). Saat membukanya kembali, Management memilih staff yang akan mengisinya.
- Pengirim otomatis berjalan di API setiap 30 detik. Jika API sempat mati, shift yang berakhir dalam tujuh hari terakhir dikejar saat API menyala lagi.
- Catatan shift wajib diisi apabila tidak ada penjualan, kecuali pada kiriman otomatis.
- Satu kombinasi tanggal operasional dan shift hanya memiliki satu laporan.
- Management dapat membuka kembali laporan yang belum lengkap atau salah. Laporan itu tetap terbuka sampai staff mengirimnya lagi, dan stok sistem ikut terkoreksi.

Logo yang digunakan aplikasi tersimpan di `apps/web/public/brand/mood-station-logo.png` dan diturunkan dari profil Instagram resmi yang diberikan mitra.

## Mode data

`DB_MODE=memory` dipakai untuk demo dan automated test. Data demo kembali ke kondisi awal setiap API direstart.

`DB_MODE=mysql` mengaktifkan persistence MySQL melalui `MYSQL_URL`. Create draft, save detail, dan submit dijalankan dalam transaction serta menulis status history dan audit log.

Untuk instalasi Windows lokal, `npm.cmd run db:configure-local` membuat database dan user aplikasi khusus menggunakan login-path administrator `moodstation-root`, lalu menyimpan kredensial acak hanya di `.env`. Perintah menolak menimpa `.env` yang sudah ada kecuali dipanggil secara eksplisit dengan `--force`.

### Menyiapkan MySQL

1. Salin `.env.example` menjadi `.env`, lalu isi `MYSQL_URL`, `JWT_SECRET`, dan konfigurasi provisioning.
2. Jalankan migration dan seed:

```powershell
npm.cmd run db:setup -w @moodstation/api
```

3. Provision akun Management pertama. `PROVISION_PASSWORD` boleh dikosongkan; sistem membuat password sementara kuat, menampilkannya satu kali, dan mewajibkan penggantian saat login pertama:

```powershell
npm.cmd run db:provision -w @moodstation/api
```

4. Ubah `DB_MODE=mysql`, lalu jalankan aplikasi.

Jalankan `db:setup` lagi setiap kali ada migration baru. Versi ini menambahkan `005_beverage_monthly_sales`, `006_late_submission`, dan `007_shift_schedule`; API MySQL tidak dapat berjalan sebelum migration terpasang. Buat backup terlebih dahulu dengan `npm.cmd run db:backup`.

Migration runner mencatat versi pada `schema_migrations`. Seed role, shift, menu, inventory, dan system setting dapat dijalankan ulang secara aman. Jangan commit file `.env`.

Sebelum perubahan data material, backup lokal dapat dibuat dengan `npm.cmd run db:backup`. Rekonsiliasi import laporan mitra dapat diulang dengan `npm.cmd run db:verify-partner-import`.

## Pemeriksaan

```powershell
npm.cmd run typecheck
npm.cmd run build
```

## Pengujian Cypress di Windows

Gunakan `npm.cmd`, bukan `npm`, agar PowerShell tidak memblokir `npm.ps1`.

Pertama kali:

```powershell
npm.cmd install --legacy-peer-deps
npx.cmd cypress install
```

Cara termudah, yaitu menyalakan aplikasi dalam mode demo, menjalankan semua test, lalu mematikannya:

```powershell
npm.cmd run test:e2e
```

Port 4000 dan 5173 harus kosong. Hentikan dahulu aplikasi yang masih berjalan.

Untuk menjalankan test satu per satu, buka dua terminal:

```powershell
# Terminal 1: aplikasi dengan data demo, tanpa mengubah file .env
npm.cmd run dev:memory

# Terminal 2: pilih salah satu
npm.cmd run cy:open     # membuka aplikasi Cypress
npm.cmd run cy:run      # semua test
npm.cmd run cy:run:fe   # front-end (FE-xx)
npm.cmd run cy:run:be   # back-end (BE-xx)
```

Hasil:

- laporan HTML: `cypress/reports/laporan-cypress.html`, berisi jumlah test, lulus/gagal, durasi, dan screenshot;
- screenshot setiap test: `cypress/screenshots/`, dengan nama `<ID> <judul> (passed|failed).png`.

Setiap `cy:run` menimpa laporan sebelumnya. Salin file HTML bila ingin menyimpannya.

Test menulis akun, laporan, dan data bulanan. Karena itu test berhenti apabila API berjalan dengan `DB_MODE=mysql`, sehingga database asli tidak tersentuh. Waktu diatur lewat header `x-demo-now` dengan tanggal acak, jadi hasilnya tidak bergantung pada jam komputer.

QA visual dapat diulang saat preview aktif:

```powershell
node scripts/visual-qa.mjs
```

