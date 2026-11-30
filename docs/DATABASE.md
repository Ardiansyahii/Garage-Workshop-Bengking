# Database, schema, dan migration

## Sumber kebenaran

- **Database kosong/instalasi baru:** `backend/src/database/migrations/full_schema.sql`.
- **Database existing:** migration incremental di direktori yang sama, setelah backup dan pemeriksaan kondisi schema.
- **Seed akun superadmin:** `backend/src/database/seeds/seedSuperadmin.js`.

Jangan menjalankan full schema terhadap database existing; perintah `CREATE TABLE` tidak dimaksudkan sebagai upgrade dan dapat berhenti pada tabel yang sudah ada.

## Instalasi MySQL Workbench

1. Buat backup jika koneksi bukan database kosong.
2. Pilih database target MySQL Workbench, lalu buka dan jalankan seluruh `full_schema.sql`.
3. Script memilih/membuat `bengkel_db`, membuat tabel, foreign key dan index.
4. Verifikasi tabel yang tercipta: `bengkels`, `users`, `vehicles`, `services`, `bookings`, `schedules`, `mitra_requests`, `otp_codes`.
5. Isi konfigurasi DB backend lalu jalankan seed superadmin dengan environment yang kuat.

Script canonical:

```text
backend/src/database/migrations/full_schema.sql
```

Schema lengkap tidak menanam akun demo atau password default.

## Migration database lama

Sebelum migration:

1. Ambil backup dump dan pastikan dapat dipulihkan.
2. Periksa database yang sedang dipilih di MySQL Workbench (`SELECT DATABASE();`).
3. Periksa kolom/index saat ini dan jalankan hanya migration yang belum diterapkan.
4. Simpan catatan tanggal/hasil; repository saat ini belum memiliki migration runner/version table.

Migration yang tersedia:

| File | Dampak | Catatan |
|---|---|---|
| `2026_11_28_add_schedule_slot_capacity.sql` | Menambahkan `schedules.slot_capacity` default 3 dan index slot booking jika belum ada. | Dirancang idempotent untuk DB yang mempunyai tabel `schedules` dan `bookings`. |
| `2026_11_28_lock_demo_accounts.sql` | Mengganti hash password lama yang diketahui pada akun demo tertentu. | Tidak menghapus baris atau history; jalankan setelah backup bila akun lama masih ada. Akun terdampak perlu reset password melalui OTP. |
| `2026_11_29_add_booking_snapshots_and_reasons.sql` | Menambah snapshot harga, sumber snapshot, alasan pembatalan, dan alasan reschedule pada `bookings`. | Harga booking lama diisi dari katalog layanan saat migration berlangsung dan ditandai sebagai estimasi; nilai historis asli tidak dapat direkonstruksi. |
| `2026_11_29_soft_delete_bookings.sql` | Menambah `bookings.deleted_at` + index, dan mengubah FK booking dari `CASCADE` menjadi `RESTRICT`. | Idempotent. Endpoint DELETE kini mengarsipkan booking; jalankan migration ini pada DB existing setelah backup. |
| `2026_11_29_add_otp_codes.sql` | Membuat tabel `otp_codes` dan index target+purpose. | Menyimpan OTP hash, payload sementara (password sudah di-hash bcrypt), TTL, attempt counter, lockout, dan consumed_at. Jalankan sebelum deploy kode OTP DB-backed. |

Jangan mengedit history migration yang sudah dipakai lingkungan lain; buat migration baru untuk perubahan schema lanjutan.

## Model data

```text
bengkels 1 ── * users (admin_bengkel; FK users.bengkel_id)
bengkels 1 ── * services
bengkels 1 ── * schedules (unik per bengkel + day_name)
users    1 ── * vehicles
users    1 ── * bookings
vehicles 1 ── * bookings
services 1 ── * bookings
bengkels 1 ── * bookings
```

| Tabel | Isi penting | Aturan relasi |
|---|---|---|
| `bengkels` | Nama, alamat, telepon. | Parent untuk admin, service, schedule dan booking. |
| `users` | Nama, WhatsApp unik, hash password, role, optional `bengkel_id`. | Role enum: `superadmin`, `admin_bengkel`, `pelanggan`. |
| `vehicles` | Pemilik, nama kendaraan, plat nomor. | FK user dengan cascade pada schema saat ini. |
| `services` | Bengkel, nama layanan, harga, deskripsi. | `price` saat ini `VARCHAR(50)` karena kontrak implementasi legacy. |
| `bookings` | Pemilik, bengkel, kendaraan, layanan, snapshot harga, tanggal/jam, kode, status, alasan perubahan, dan `deleted_at`. | Status enum `Menunggu`, `Diproses`, `Selesai`, `Batal`; snapshot sumber `booking` adalah harga saat booking, sedangkan `migration` merupakan estimasi. Alasan pembatalan/reschedule maksimal 500 karakter. `deleted_at` menandai arsip soft-delete. |
| `schedules` | Bengkel, hari, jam buka/tutup, tutup, kapasitas. | Unique `(bengkel_id, day_name)`; kapasitas default 3. |
| `mitra_requests` | Kontak pemilik/bengkel dan status pengajuan. | Status: `pending`, `approved`, `rejected`. |
| `otp_codes` | OTP hash, purpose, payload sementara, TTL, attempt, lockout, dan `consumed_at`. | Purpose: `register`, `reset_password`, `profile_update`; FK `user_id` opsional dengan cascade. `payload_password` menyimpan hash bcrypt, bukan plaintext; baris kedaluwarsa dibersihkan setelah 1 hari saat OTP baru diterbitkan. |

Riwayat booking adalah data penting. Schema instalasi baru memakai `ON DELETE RESTRICT` pada empat FK `bookings`, dan migration existing mengubah rule `CASCADE` menjadi `RESTRICT`. Endpoint DELETE tidak menghapus baris; ia mengisi `deleted_at`. Query aktif menyaring `deleted_at IS NULL`, sementara pengecekan penghapusan parent tetap mempertimbangkan seluruh booking termasuk yang diarsipkan.

## Persiapan akun awal

Jalankan dari folder `backend` setelah mengisi `SUPERADMIN_NAME`, `SUPERADMIN_WHATSAPP`, dan `SUPERADMIN_PASSWORD` di `.env`:

```powershell
node -r dotenv/config src/database/seeds/seedSuperadmin.js
```

Seed memakai password validation dan bcrypt hash. Jika nomor sudah terdaftar, seed tidak mengganti password/role akun yang ada. Jangan memakai password contoh atau shared credentials.

## Koneksi aplikasi

Backend membaca:

```env
DB_HOST=127.0.0.1
DB_USER=your_local_user
DB_PASSWORD=your_local_password
DB_NAME=bengkel_db
```

Pool berada di `backend/src/shared/config/db.js` dengan limit koneksi 20. Credential production tidak boleh memakai akun DB root.

## Aturan schema change

- Jaga `full_schema.sql` dan migration DB existing tetap konsisten.
- Migration harus punya urutan, dampak, kondisi prasyarat, dan prosedur rollback/backup yang jelas.
- Tinjau FK/index/query yang terdampak dan uji pada MySQL yang sesuai versi deployment.
- Hindari operasi destructive, `DROP DATABASE`, atau seed secret/demo pada jalur instalasi biasa.
- Jika perubahan butuh lock, cek rencana lock dan dampak downtime pada tabel besar.
