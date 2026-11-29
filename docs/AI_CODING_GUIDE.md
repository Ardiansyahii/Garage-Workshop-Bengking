# AI coding / vibe engineering guide

Panduan ini membuat sesi coding AI lebih terarah, dapat diverifikasi, dan tidak mengandalkan tebakan.

## Siklus kerja yang disarankan

### 1. Beri konteks dan tujuan

Minta agent terlebih dahulu menyebutkan:

- outcome user yang terukur;
- layar, endpoint, tabel dan role yang terdampak;
- perilaku yang harus tetap sama;
- asumsi/pertanyaan terbuka;
- risiko dan test yang akan dijalankan.

Untuk tugas jelas dan kecil, agent boleh langsung implementasi dengan asumsi minimal yang ditulis eksplisit.

### 2. Trace implementasi end-to-end

Untuk perubahan UI, ikuti:

```text
web/mobile screen → request helper → Express route → auth/role middleware
→ controller/business rule → SQL/schema → response/error UI
```

Jangan menyimpulkan backend ada hanya dari tampilan tombol. Jangan menganggap UI validation cukup untuk keamanan.

### 3. Implementasikan dengan scope kecil

- Reuse pola dan helper lokal.
- Jangan refactor file/folder unrelated.
- Jaga kompatibilitas web dan mobile jika API shared.
- Untuk API/data, verifikasi ownership, tenant/bengkel scope, invalid input, unauthorized role, dan concurrency bila relevan.
- Untuk jadwal/booking, periksa timezone, tanggal lampau, status aktif, kapasitas, race condition, dan perubahan tanggal cepat pada UI.
- Untuk database, sediakan migration baru + update full schema; jangan menjalankan script destructive.

### 4. Verifikasi berdasarkan perilaku yang diminta

Pilih command terkecil yang menutupi perubahan, misalnya:

```powershell
# dari backend/
npm test

# dari bengkel-app/
npm run lint
npm run build

# dari bengkel-mobile/
npm run lint
```

Untuk API sensitif tambah tes ownership/role rejection. Untuk UI async, periksa loading, empty, error, retry, dan status 401 vs 403. Untuk SQL, uji pada versi MySQL yang digunakan; jangan klaim sudah teruji jika hanya membaca file.

### 5. Tutup pekerjaan dengan bukti

Jawaban agent harus menyebut:

1. File/behavior yang diubah dan alasan.
2. Tes/command beserta hasil.
3. Migration, env, atau tindakan manual yang perlu dilakukan.
4. Risiko atau validasi yang belum dapat dijalankan.

## Peta kode cepat

| Ingin mengubah… | Mulai dari… | Jangan lupa cek… |
|---|---|---|
| Login/register/OTP | `backend/src/modules/auth/`, `bengkel-app/src/app/login/`, `register/`, `verify/` | Mobile login/verify/reset, cookie vs Bearer, TTL/rate limit. |
| Booking | `backend/src/modules/bookings/`, `bookingRules.js` | Web `booking`, `dashboard`, admin; mobile `booking.jsx`, `RiwayatService.jsx`; migration/index. |
| Kapasitas/jadwal | `backend/src/modules/schedules/`, booking controller | Slot availability, admin schedule UI, mobile & web, transaksi. |
| Profil dan kendaraan | `backend/src/modules/profile/`, `users/`, `vehicles/` | API routes, ownership, OTP update, web/mobile screen. |
| Data service/bengkel | `services/`, `bengkels/` | Booking history, role scope, delete behavior. |
| API auth web | `bengkel-app/src/utils/api.js`, `src/proxy.js` | JWT hanya HttpOnly cookie di web; backend tetap authoritative. |
| Konfigurasi mobile API | `bengkel-mobile/config/api.js`, `lib/api.js` | Physical device vs emulator, token storage, timeout. |
| Schema | `backend/src/database/migrations/` | Full schema, incremental migration, controller, data backup. |

## Guardrails khusus project

- Role valid: `pelanggan`, `admin_bengkel`, `superadmin`.
- Web auth via `auth_token` HttpOnly cookie; mobile auth via Bearer.
- OTP enam digit dan penyimpanan OTP sekarang in-memory.
- Booking satu slot satu jam, default kapasitas 3, pelanggan dapat cancel/reschedule saat `Menunggu`.
- Harga service tersimpan sebagai `VARCHAR(50)` saat ini; jangan ubah format tanpa migrasi dan kompatibilitas client.
- Minta persetujuan sebelum mengubah aturan status, durasi, cutoff pembatalan, kapasitas, atau kebijakan data deletion.

## Prompt template

```text
Tujuan:
[Jelaskan perubahan yang terlihat/terukur]

Perilaku yang harus dipertahankan:
[Role, endpoint, platform, edge case]

Batasan:
- Jangan ubah file/fitur di luar scope.
- Jangan mengasumsikan fitur berfungsi tanpa bukti di source/test.
- Jangan commit secret atau menjalankan operasi destruktif.

Sebelum implementasi, trace UI → API → controller → database dan sebutkan
file serta risiko. Setelah itu implementasikan perubahan kecil, jalankan
validasi relevan, dan laporkan hasil serta hal yang belum dapat diuji.
```

## Contoh test matrix sebelum rilis

| Area | Skenario minimum |
|---|---|
| Auth | valid/invalid credentials, expired token, role salah, OTP salah/expired/benar, Fonnte gagal. |
| Booking | date invalid/past, slot tutup/full/tersedia, vehicle bukan milik user, service bengkel lain. |
| Ownership | pelanggan A meminta booking pelanggan B; admin bengkel A membaca/update data bengkel B. |
| Transisi | cancel/reschedule hanya `Menunggu`; status terminal tidak dapat kembali ke status aktif tanpa aturan baru. |
| Concurrency | request paralel pada slot terakhir tidak boleh menghasilkan booking melampaui kapasitas. |
| UI | jaringan gagal, API 4xx/5xx, kosong, loading, retry, sesi 401 dan forbidden 403. |
