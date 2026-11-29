# Arsitektur saat ini

## Gambaran komponen

```text
Browser
  └─ Next.js App Router (bengkel-app)
       ├─ UI pages/components
       ├─ proxy.js: convenience routing halaman berdasarkan role pada JWT payload
       └─ /api/* rewrite ───────────────┐
                                        v
Mobile app (Expo) ── HTTP + Bearer ──> Express API (backend)
                                        ├─ auth/role middleware
                                        ├─ HMVC modules: controller + routes
                                        ├─ mysql2 connection pool ──> MySQL
                                        └─ Fonnte HTTP API (opsional)
```

## Backend

- Entry point `backend/src/server.js`: load `backend/.env`, import Express app, listen pada `PORT` (default 4000), dan graceful shutdown.
- `backend/src/app.js`: Helmet, CORS, JSON body limit, cookie parser, rate limiter, route mounts, 404, dan error handler.
- `backend/src/modules/<feature>/`: route/controller per domain.
- `backend/src/shared/`: middleware JWT/role, koneksi DB, helper password/OTP/booking dan integrasi WhatsApp.
- Database diakses langsung melalui pool `mysql2/promise`; belum ada ORM/repository layer atau schema migration runner.

## Frontend web

- Next.js App Router berada di `bengkel-app/src/app/`.
- Browser memanggil `/api/*`; rewrite di `bengkel-app/next.config.mjs` meneruskan ke `API_BACKEND_URL` (fallback `http://localhost:4000`).
- `fetchWithAuth` memakai cookie same-origin dan mengarahkan ke login saat menerima 401.
- `src/proxy.js` decode payload JWT untuk memilih/menolak halaman berdasarkan role. Decode payload di proxy bukan verifikasi signature dan bukan otorisasi API; backend yang memverifikasi token.
- UI menyimpan profil ringkas untuk rendering. Jangan memakai data tersebut untuk keputusan hak akses server.

## Aplikasi mobile

- Expo Router berada di `bengkel-mobile/app/`.
- API URL diatur `bengkel-mobile/config/api.js`; emulator Android default ke `10.0.2.2`, web/iOS default `localhost`.
- Helper `bengkel-mobile/lib/api.js` mengirim Bearer token dari AsyncStorage, memiliki timeout 15 detik, dan menangani sesi expired.
- Endpoint login hanya mengembalikan token pada request bertanda `X-Client-Platform: mobile`.
- Mengubah kontrak API perlu cek pemanggil web dan mobile, bukan hanya satu layar.

## Autentikasi dan boundary kepercayaan

1. `/api/auth/login` memeriksa password hash lalu menandatangani JWT 24 jam.
2. Web menerima cookie `auth_token` HttpOnly, SameSite Lax; frontend mengirim cookie same-origin.
3. Mobile meminta token eksplisit dan mengirimkannya sebagai `Authorization: Bearer ...`.
4. `verifyToken` memverifikasi JWT dengan `JWT_SECRET`; `authorizeRole` membatasi role di route.
5. Controller tetap harus membatasi resource ke `req.user.id`/`req.user.bengkel_id`.

Jangan mengandalkan route guard UI untuk keamanan data. CORS juga bukan pengganti autentikasi/otorisasi.

## Alur booking

1. UI mengambil bengkel, layanan, jadwal/availability.
2. Backend menentukan pengguna dari JWT; mengecek kendaraan dan layanan terhadap pemilik/bengkel.
3. Backend memvalidasi tanggal, slot satu jam, jadwal buka, dan kapasitas.
4. Booking disimpan di MySQL; notifikasi WhatsApp dikirim setelah transaksi berhasil.
5. Admin memperbarui status melalui API yang membatasi bengkel dan status transition.

Transaksi/locking berada di controller. Uji ulang konkurensi di MySQL nyata sebelum menyatakan kapasitas aman pada beban paralel.

## Integrasi eksternal dan batasan runtime

- Fonnte hanya berfungsi jika `FONNTE_TOKEN` benar dan jaringan/provider dapat diakses.
- OTP disimpan dalam `Map` di memory, bukan di database/Redis; reset proses menghilangkan OTP pending dan multi-instance tidak berbagi state.
- Rate limit API saat ini memakai memory process. Reverse proxy atau deployment multi-instance memerlukan konfigurasi proxy/store yang sesuai.
- Backend tidak menyediakan queue/outbox untuk memastikan retry/pengiriman notifikasi setelah database commit.

## Prinsip perubahan arsitektur

- Pertahankan satu sumber kebenaran untuk aturan domain di backend.
- Hindari duplikasi validasi hanya di UI; UI memberi feedback awal, server tetap memvalidasi.
- Perubahan schema perlu full schema untuk database baru serta migration terpisah untuk database existing.
- Dokumentasikan perbedaan web/mobile dan error/status response dalam [API Reference](./API_REFERENCE.md).
