# BengkelKu

Aplikasi booking servis kendaraan dengan frontend web, aplikasi mobile Expo, backend REST API, dan database MySQL. Dokumen ini menjelaskan implementasi yang ada saat ini; fitur yang masih direncanakan ditandai terpisah di [PRD.md](./PRD.md).

## Peta project

| Direktori | Tanggung jawab |
|---|---|
| `backend/` | Express API, autentikasi/otorisasi, business logic, koneksi MySQL, migrations, dan seed superadmin. |
| `bengkel-app/` | Web Next.js App Router. Request web ke `/api/*` diteruskan ke backend melalui Next rewrite. |
| `bengkel-mobile/` | Aplikasi React Native/Expo. Memanggil backend langsung menggunakan base URL di `config/api.js`. |
| `docs/` | Arsitektur, API/database, dan workflow untuk developer serta AI coding agent. |

Mulai membaca: [PRD](./PRD.md), [instruksi agent](./AGENTS.md), [arsitektur](./docs/ARCHITECTURE.md), [referensi API](./docs/API_REFERENCE.md), [panduan database](./docs/DATABASE.md), dan [AI coding guide](./docs/AI_CODING_GUIDE.md).

## Teknologi

- **Web:** Next.js 16, React 19, Tailwind CSS.
- **Mobile:** Expo SDK 54, Expo Router, React Native.
- **API:** Node.js, Express 5, `mysql2`.
- **Database:** MySQL.
- **Auth:** JWT; web menggunakan HttpOnly cookie, mobile menyimpan token melalui storage aplikasi.
- **Notifikasi:** WhatsApp melalui Fonnte jika `FONNTE_TOKEN` tersedia.

## Persyaratan lokal

- Node.js LTS yang kompatibel dengan paket project (disarankan Node 20 atau lebih baru).
- npm.
- MySQL 8+ atau versi MySQL/MariaDB yang mendukung schema pada file SQL.
- Git.
- Untuk mobile: Expo Go atau Android/iOS development environment sesuai target.

## Setup database baru (MySQL Workbench)

1. Pastikan MySQL aktif.
2. Buka `backend/src/database/migrations/full_schema.sql` di MySQL Workbench.
3. Jalankan seluruh script dengan tombol **Execute**.
4. Verifikasi schema `bengkel_db` berisi tabel `bengkels`, `users`, `vehicles`, `services`, `bookings`, `schedules`, `mitra_requests`, dan `otp_codes`.

File tersebut membuat schema lengkap untuk **database baru yang kosong**, tanpa akun/demo data. Ia tidak menghapus database, tetapi bukan migration dan tidak dimaksudkan dijalankan ulang pada database yang sudah berisi tabel. Lihat [Database guide](./docs/DATABASE.md) untuk instalasi database lama dan backup.

### Database yang sudah ada

Jangan jalankan full schema di atas pada database produksi/berisi data. Backup terlebih dahulu, lalu periksa skema saat ini dan jalankan migration yang relevan satu per satu:

- `2026_11_28_add_schedule_slot_capacity.sql` menambah kapasitas slot booking.
- `2026_11_28_lock_demo_accounts.sql` menonaktifkan kredensial bersama akun demo lama tanpa menghapus akun atau riwayatnya.
- `2026_11_29_add_booking_snapshots_and_reasons.sql` menambahkan snapshot harga dan alasan pembatalan/reschedule. Harga booking lama hanya dapat diisi sebagai estimasi dari katalog saat migration dijalankan.

Migration untuk database lama dan full schema untuk instalasi baru adalah dua jalur berbeda.

## Setup backend

```powershell
cd backend
npm ci
```

Buat `backend/.env` (jangan commit file ini):

```env
PORT=4000
NODE_ENV=development
CORS_ORIGIN=http://localhost:3000
DB_HOST=127.0.0.1
DB_USER=root
DB_PASSWORD=
DB_NAME=bengkel_db
JWT_SECRET=replace_with_a_long_random_secret

# Diperlukan hanya untuk membuat akun superadmin via seed:
SUPERADMIN_NAME=Superadmin
SUPERADMIN_WHATSAPP=628xxxxxxxxxx
SUPERADMIN_PASSWORD=replace_with_a_unique_strong_password

# Opsional untuk OTP dan notifikasi WhatsApp:
FONNTE_TOKEN=
```

`JWT_SECRET` wajib ada sebelum backend start. Password harus memenuhi validasi project (minimal 8 karakter, huruf besar, huruf kecil, angka). Setelah schema tersedia, buat akun superadmin pertama:

```powershell
node -r dotenv/config src/database/seeds/seedSuperadmin.js
npm start
```

Backend default berjalan di `http://localhost:4000`. `npm run dev` mengandalkan `nodemon`, tetapi package backend saat ini tidak mencantumkannya sebagai dependency; gunakan `npm start` kecuali nodemon sudah disediakan di lingkungan lokal.

## Setup web

```powershell
cd bengkel-app
npm ci
npm run dev
```

Web tersedia di `http://localhost:3000`. Jika backend bukan di `http://localhost:4000`, buat `bengkel-app/.env.local`:

```env
API_BACKEND_URL=http://localhost:4000
```

Frontend memakai rewrite same-origin untuk request `/api/*`. Jangan menaruh token rahasia di `NEXT_PUBLIC_*`.

Perintah verifikasi:

```powershell
npm run lint
npm run build
```

## Setup mobile

```powershell
cd bengkel-mobile
npm ci
npm start
```

Mobile membaca base URL dari `bengkel-mobile/config/api.js`. Emulator Android menggunakan `10.0.2.2`; device fisik harus diarahkan ke alamat IP laptop yang bisa dijangkau dari jaringan Wi-Fi yang sama. Jangan commit token atau kredensial ke file konfigurasi.

## Tes

```powershell
# Backend
cd backend
npm test

# Web
cd ..\bengkel-app
npm run lint
npm run build
```

Tes backend saat ini memakai Node test runner (`node --test`). Belum ada suite otomatis integrasi MySQL/browser; verifikasi manual alur utama tetap diperlukan. Lihat [AI coding guide](./docs/AI_CODING_GUIDE.md) sebelum memulai perubahan.

## Role dan alur produk saat ini

- **Pelanggan:** registrasi + OTP WhatsApp, login, melihat bengkel/layanan, booking, melihat riwayat, dan mengelola profil.
- **Admin bengkel:** mengelola layanan, jadwal/kapasitas, dan booking yang berada di bengkel sendiri.
- **Superadmin:** mengelola bengkel, akun admin bengkel, pengajuan mitra, data pelanggan/kendaraan, dan booking global.
- Booking pelanggan hanya dapat dibatalkan atau dijadwalkan ulang saat status `Menunggu`; alasan wajib dicatat dan perubahan langsung berlaku. Status booking memiliki transisi terbatas. Slot berinterval satu jam, kapasitas default 3 dan dapat dikonfigurasi untuk setiap jadwal hari bengkel.

Endpoint dan batas akses lengkap: [API Reference](./docs/API_REFERENCE.md).

## Keamanan dan batasan operasional

- Jangan commit `.env`, token Fonnte, JWT secret, password, dump database produksi, atau data pribadi.
- Backend memverifikasi JWT dan role; proxy web bukan pengganti otorisasi API.
- OTP disimpan persistently di tabel `otp_codes` dengan TTL 5 menit, hash kode, batas 5 percobaan, lockout 15 menit, dan cooldown pengiriman ulang 60 detik; jalankan migration OTP sebelum deploy ke database existing.
- Gunakan HTTPS, secret unik, backup rutin, dan akun DB dengan privilege minimum di luar development lokal.
- Detail data dan relasi ada di [Database guide](./docs/DATABASE.md).

## Kontribusi

Ikuti [AGENTS.md](./AGENTS.md) dan [AI coding guide](./docs/AI_CODING_GUIDE.md). Perubahan schema harus menjaga konsistensi SQL, controller, UI web/mobile, dokumentasi, dan migration. Jalankan validasi yang relevan dan catat dengan jelas bila MySQL/device/browser belum dapat diuji.
