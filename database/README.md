# Database Mood Station Cafe Reporting

Target: MySQL 8.0.16 atau lebih baru.

## Urutan pemasangan yang direkomendasikan

```powershell
Set-Location mvp
Copy-Item .env.example .env
npm.cmd run db:setup -w @moodstation/api
```

`db:setup` membuat database, mencatat migration, menjalankan `schema.sql`, dan menyinkronkan `seed.sql`. Schema mencakup tabel, foreign key, check constraint, trigger total, dan view rekap. Seed bersifat idempotent untuk role, shift, system settings, 28 menu mitra, dan 49 inventory mitra.

Migration `002_sales_qty_integer` memastikan kuantitas menu terjual berupa integer. Kuantitas inventory tetap decimal karena dapat memakai unit pecahan.

Migration `003_users_force_password_change` menambahkan flag keamanan yang memblokir fitur operasional sampai pengguna mengganti password sementara.

Migration `004_partner_paper_reports` menggantikan master demo dengan data aktif hasil transkripsi dua lembar mitra, mengarsipkan laporan inventory 17 September 2026 dan penjualan 20 September 2026, serta mencatat variance, status history, dan audit import. Master demo lama dinonaktifkan agar tidak muncul pada form operasional, tetapi tidak dihapus paksa.

Migration `005_beverage_monthly_sales` membuat tabel `beverage_monthly_sales`, yaitu total penjualan minuman per bulan yang diisi Management untuk prakiraan.

Migration `006_late_submission` menambahkan kolom `shift_reports.late_reason` untuk alasan laporan terlambat.

Migration `007_shift_schedule` menonaktifkan jadwal lama tanpa menghapusnya, sehingga laporan lama tetap menampilkan shift dan jam aslinya. Empat shift baru (Full Time Pagi dan Malam, Limited Hour 1 dan 2) diisi oleh `seed.sql`.

## Akun awal

Akun sengaja tidak dimasukkan ke seed. Isi `PROVISION_NAME`, `PROVISION_EMAIL`, dan `PROVISION_ROLE` pada environment lokal. `PROVISION_PASSWORD` opsional; jika kosong, script membuat password sementara kuat secara otomatis. Kemudian jalankan:

```powershell
npm.cmd run db:provision -w @moodstation/api
```

Password sementara ditampilkan satu kali di terminal, di-hash dengan bcrypt cost 12 sebelum ditulis ke database, dan wajib diganti pada login pertama. Jangan menyimpan password produksi di SQL atau repository.

## Aturan aplikasi yang wajib dijalankan dalam transaksi

Database menjaga constraint struktural, tetapi backend tetap bertanggung jawab atas:

- menentukan tanggal operasional dari shift;
- membatasi pembuatan laporan pada shift aktif, masa tenggang, atau masa terlambat 24 jam;
- memastikan hanya `submitted_by` yang mengubah draft/reopened report; Management dapat mengalihkannya ke staff lain;
- memvalidasi kelengkapan sales dan inventory sebelum submit;
- membuat dan menyelesaikan flag;
- mencatat status history dan audit log;
- menghasilkan stock movement ketika pembelian dikonfirmasi atau adjustment diposting; dan
- mencegah race condition dengan row lock dan transaksi.

## Nilai konfigurasi awal

Jam shift, jendela submit 30 menit sebelum selesai, masa tenggang 60 menit, pengiriman terlambat 24 jam, komisi Rp500, dan toleransi variance adalah nilai awal yang dapat diubah setelah konfirmasi mitra.

## Mode runtime

- `DB_MODE=memory`: demo dan automated test tanpa persistence.
- `DB_MODE=mysql`: API memuat users/master/laporan dari MySQL dan menyimpan mutasi melalui transaction.

Smoke test nyata telah dijalankan dengan MySQL Community Server 8.4.13. Migration, seed, provisioning, transaksi laporan, reopen/resubmit, audit, trigger, view, dan persistence setelah restart berhasil. Lihat `../docs/08-mysql-smoke-test.md`.

