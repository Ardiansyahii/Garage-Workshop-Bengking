# API Reference (berdasarkan route backend)

Base URL lokal API: `http://localhost:4000/api`. Untuk web, gunakan path `/api/...` pada origin Next.js; rewrite meneruskan request ke backend. Kecuali endpoint yang ditandai publik, route membutuhkan JWT valid.

**Role:** `pelanggan`, `admin_bengkel`, `superadmin`. Controller dapat menerapkan scope resource lebih sempit dari role route. Gunakan response API sebagai kontrak aktual; dokumen ini adalah index, bukan spesifikasi OpenAPI.

## Auth — `/auth`

| Method | Path | Akses | Tujuan |
|---|---|---|---|
| POST | `/auth/register` | Publik | Meminta OTP pendaftaran pelanggan. |
| POST | `/auth/verify-otp` | Publik | Memverifikasi OTP dan mengaktifkan pelanggan. |
| POST | `/auth/login` | Publik | Login. Web mendapat cookie; mobile meminta `X-Client-Platform: mobile` untuk menerima token pada response. |
| POST | `/auth/request-reset-otp` | Publik | Meminta OTP reset password. |
| POST | `/auth/reset-password` | Publik | Reset password dengan OTP. |
| POST | `/auth/logout` | Publik | Menghapus cookie sesi web. |

OTP enam digit berlaku lima menit dan disimpan persistently di database (`otp_codes`) dalam bentuk hash. Percobaan salah dibatasi lima kali dengan lockout 15 menit; lockout juga menolak permintaan kode baru. Permintaan kode baru memiliki cooldown 60 detik dan dapat merespons `429`. Payload perubahan profil disimpan sebagai hash password (bcrypt), bukan plaintext.

## Bengkel dan layanan

| Method | Path | Route guard | Scope/keterangan |
|---|---|---|---|
| GET | `/bengkels` | Login | Daftar bengkel. |
| POST | `/bengkels` | Superadmin | Membuat bengkel. |
| DELETE | `/bengkels/:id` | Superadmin | Menghapus bengkel; controller menolak jika ada booking terkait. |
| GET | `/services` | Login | Daftar layanan; admin dibatasi ke bengkelnya. Mendukung filter `bengkel_id`, pagination dan search. |
| POST | `/services` | Admin bengkel / superadmin | Membuat layanan; admin diarahkan ke bengkel terikat token. |
| DELETE | `/services/:id` | Admin bengkel / superadmin | Menghapus layanan; scope admin dibatasi ke bengkelnya dan riwayat booking dilindungi. |

## Booking dan jadwal

| Method | Path | Route guard | Tujuan |
|---|---|---|---|
| GET | `/bookings` | Login | Daftar booking; pelanggan melihat miliknya, admin melihat bengkel sendiri, superadmin dapat filter. Query mendukung `page`, `limit`, `search`. |
| GET | `/bookings/availability?bengkel_id=…&date=YYYY-MM-DD` | Pelanggan | Slot satu jam dan kapasitas tersisa pada tanggal tersebut. |
| POST | `/bookings` | Pelanggan | Membuat booking. Identitas pelanggan diambil dari token, bukan body. |
| PATCH | `/bookings/:id/cancel` | Pemilik booking, pelanggan | Membatalkan booking saat status `Menunggu`; wajib mengirim `reason` string (maks. 500 karakter). Efektif langsung. |
| PATCH | `/bookings/:id/reschedule` | Pemilik booking, pelanggan | Reschedule saat status `Menunggu`; wajib mengirim tanggal/jam baru dan `reason` string (maks. 500 karakter). Efektif langsung. |
| PATCH | `/bookings/:id/status` | Admin bengkel / superadmin | Mengubah status sesuai transition dan scope; status `Batal` wajib disertai `reason` (maks. 500 karakter). |
| DELETE | `/bookings/:id` | Admin bengkel / superadmin | Mengarsipkan booking sesuai scope (soft-delete); riwayat tetap tersimpan. |
| PATCH | `/booking/cancel` | Pelanggan | Alias kompatibilitas mobile lama; booking id pada body. |
| PATCH | `/booking/reschedule` | Pelanggan | Alias kompatibilitas mobile lama; booking id dan tanggal/jam baru pada body. |
| GET | `/schedules/:bengkel_id` | Login | Membaca jadwal; admin hanya dapat membaca bengkel sendiri. |
| POST | `/schedules` | Admin bengkel / superadmin | Membuat jadwal. |
| PUT | `/schedules/:id` | Admin bengkel / superadmin | Mengubah jadwal, jam, hari, kapasitas (1–100). |
| DELETE | `/schedules/:id` | Admin bengkel / superadmin | Menghapus jadwal dengan scope role. |

Slot satu jam yang ditawarkan harus selesai sebelum/tepat jam tutup. Kapasitas default 3. Status `Menunggu` dan `Diproses` memakai kapasitas aktif. Booking yang diarsipkan (`deleted_at` terisi) tidak dihitung dalam kapasitas dan tidak muncul pada daftar; endpoint DELETE mengarsipkan, bukan menghapus baris.

Response daftar booking menyertakan `service_price_snapshot` melalui field `price`, `price_is_estimate`, `cancellation_reason`, dan `latest_reschedule_reason`. Data lama yang harga historisnya tidak tersedia ditandai sebagai estimasi setelah migration.

## Akun, kendaraan, dan profil

| Method | Path | Route guard | Tujuan |
|---|---|---|---|
| GET | `/users/profile` | Login | Membaca profil akun aktif. |
| POST | `/users/profile/request-update-otp` | Login | Meminta OTP untuk update profil tertentu. |
| PUT | `/users/profile` | Login | Mengonfirmasi update profil via OTP. |
| GET | `/users` | Admin bengkel / superadmin | Daftar pelanggan; admin hanya pelanggan yang punya booking di bengkelnya. |
| POST | `/users` | Admin bengkel / superadmin | Membuat akun pelanggan. |
| DELETE | `/users/:id` | Superadmin | Menghapus pelanggan; controller menolak jika mempunyai booking. |
| GET | `/vehicles` | Login | Daftar kendaraan; scope pelanggan/admin ditentukan controller. |
| POST | `/vehicles` | Admin bengkel / superadmin | Membuat kendaraan untuk pelanggan yang diizinkan. |
| DELETE | `/vehicles/:id` | Admin bengkel / superadmin | Menghapus kendaraan jika tidak merusak riwayat booking. |
| GET | `/profile` | Login | Profil gabungan user dan bengkel sesuai role. |
| PUT | `/profile/user` | Pelanggan | Update profil pelanggan. |
| PUT | `/profile/admin` | Admin bengkel | Update profil admin. |
| PUT | `/profile/bengkel` | Admin bengkel | Update detail bengkel yang terikat. |

## Operasi superadmin dan mitra

| Method | Path | Route guard | Tujuan |
|---|---|---|---|
| GET/POST | `/admin-bengkel` | Superadmin | Daftar dan membuat akun admin bengkel. |
| PUT/DELETE | `/admin-bengkel/:id` | Superadmin | Mengubah/menghapus akun admin bengkel. |
| GET | `/superadmin-bookings` | Superadmin | Daftar booking global. |
| PUT/DELETE | `/superadmin-bookings/:id` | Superadmin | Update status atau mengarsipkan booking global melalui modul khusus. |
| POST | `/register-mitra` | Publik | Mengajukan pendaftaran mitra. |
| GET | `/register-mitra/requests` | Superadmin | Melihat permintaan mitra. |
| POST | `/register-mitra/approve/:id` | Superadmin | Menyetujui permintaan mitra. |
| POST | `/register-mitra/reject/:id` | Superadmin | Menolak permintaan mitra. |

## Konvensi integrasi

- JSON request menggunakan `Content-Type: application/json`.
- Untuk browser, kirim cookie same-origin; jangan tambahkan JWT ke localStorage.
- Untuk mobile, kirim `Authorization: Bearer <token>` melalui helper `bengkel-mobile/lib/api.js`.
- API umumnya mengembalikan `{ success, message, data }`; bentuk khusus seperti `user`, `pagination`, atau `booking_code` mengikuti endpoint.
- HTTP 401 berarti autentikasi hilang, tidak valid, atau expired; client sebaiknya membersihkan sesi dan mengarahkan ke login. HTTP 403 berarti token valid tetapi role/scope tidak diizinkan; jangan dijadikan logout global.
- Controller + route adalah sumber kebenaran untuk field wajib, validasi dan error code. Bila mengubah kontrak, update kedua client dan dokumen ini.
