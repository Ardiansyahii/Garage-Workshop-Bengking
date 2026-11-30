# PRD — BengkelKu

- **Status dokumen:** baseline produk dan implementasi yang berjalan saat ini.
- **Terakhir ditinjau:** 2026-11-29.
- **Tujuan:** menyamakan pemahaman product owner, developer, dan AI coding agent. Dokumen ini tidak mengklaim fitur bekerja hanya karena ada file UI; status harus dibuktikan melalui source dan validasi.

## 1. Ringkasan produk

BengkelKu adalah platform booking servis kendaraan yang menghubungkan pelanggan dengan bengkel mitra. Pelanggan mengajukan jadwal berdasarkan jam operasional dan kapasitas slot; admin bengkel mengelola booking dan operasional; superadmin mengelola mitra dan administrasi lintas bengkel. Produk memiliki web Next.js dan mobile Expo yang menggunakan backend Express dan MySQL yang sama.

## 2. Masalah dan tujuan

**Masalah:** reservasi melalui pesan/telepon sulit dilihat bersama, ketersediaan jadwal tidak transparan, dan admin perlu mengelola permintaan di satu tempat.

**Tujuan produk:**

1. Menyediakan pendaftaran/login dan identitas akun berdasarkan nomor WhatsApp.
2. Menampilkan bengkel dan layanan sehingga pelanggan dapat memilih booking.
3. Membatasi booking terhadap jam operasional serta kapasitas per slot.
4. Memberi admin bengkel daftar booking dalam scope bengkelnya.
5. Memberi superadmin alat untuk mengelola bengkel, admin, dan pengajuan mitra.
6. Menyampaikan OTP dan pemberitahuan melalui WhatsApp ketika provider Fonnte dikonfigurasi.

## 3. Pengguna dan hak akses

| Persona | Kebutuhan | Akses inti |
|---|---|---|
| Pelanggan | Menemukan bengkel/layanan, memesan waktu, memantau dan mengelola booking sendiri. | Registrasi OTP, booking, riwayat, profil, reset password. |
| Admin bengkel | Mengelola operasi pada bengkel yang ditugaskan. | Layanan, jadwal/kapasitas, booking dan perubahan status dalam bengkel terkait. |
| Superadmin | Mengelola platform dan mitra. | Pengajuan mitra, bengkel, admin bengkel, pelanggan/kendaraan, booking global. |

Sumber otorisasi yang authoritative adalah backend JWT middleware dan pemeriksaan scope data di server; UI/proxy tidak memberi hak akses API.

## 4. Scope implementasi saat ini

### Authentication dan profil

- Registrasi pelanggan dengan OTP WhatsApp enam digit.
- Login JWT 24 jam: web menerima HttpOnly cookie; client mobile dapat meminta token melalui header `X-Client-Platform: mobile`.
- Reset password dengan OTP, update profil pelanggan via OTP, serta logout web dengan menghapus cookie.
- Pembuatan superadmin pertama melalui seed yang mengambil nilai dari environment.

**Catatan implementasi:** OTP disimpan di database bersama (`otp_codes`) sehingga tetap ada setelah restart dan dapat dipakai beberapa instance backend. Kode OTP di-hash, berlaku 5 menit, dibatasi 5 percobaan dengan lockout 15 menit, dan pengiriman ulang dibatasi cooldown 60 detik. Lockout juga menolak permintaan kode baru, dan password baru pada payload perubahan profil disimpan sebagai hash bcrypt, bukan plaintext.

### Booking

- Pelanggan memilih bengkel, layanan, kendaraan, tanggal, dan slot jam.
- Slot dibuat per satu jam penuh sesuai waktu buka/tutup.
- Default kapasitas tiga booking aktif per slot; `slot_capacity` dapat diatur di jadwal.
- Hanya booking berstatus `Menunggu` yang dapat dibatalkan atau di-reschedule oleh pelanggan.
- Booking yang sudah masuk proses tidak dapat diubah jadwal oleh pelanggan.
- Status yang tersedia: `Menunggu`, `Diproses`, `Selesai`, `Batal`.

**Batasan MVP:** durasi tiap layanan dianggap satu jam; belum ada alokasi mekanik/bay, kalender hari libur khusus, maupun kapasitas per service.

### Operasi dan mitra

- Admin bengkel mengelola layanan, jadwal, kapasitas slot, dan booking bengkelnya.
- Superadmin memproses permintaan mitra dan mengelola data global.
- Penghapusan entity yang mempunyai riwayat booking ditolak agar relasi/riwayat tetap utuh.
- Booking tidak dihapus permanen; endpoint DELETE mengarsipkan booking melalui `deleted_at` dan daftar aktif menyembunyikan arsip.
- Fonnte dipakai untuk OTP/notifikasi jika token tersedia; integrasi provider eksternal perlu diuji dengan kredensial dan lingkungan yang sesuai.

### Kanal aplikasi

- Web Next.js dan mobile Expo memakai API yang sama.
- Web melewati Next rewrite pada `/api/*`.
- Mobile memakai URL langsung yang dikonfigurasi di `bengkel-mobile/config/api.js`.
- Mobile harus konsisten pada aturan slot dan validasi yang authoritative di backend.

## 5. Aturan bisnis terverifikasi

1. Nomor WhatsApp dinormalisasi sebelum lookup akun.
2. OTP adalah enam digit; jangan mengganti panjang di satu kanal saja.
3. Booking baru harus terkait dengan pelanggan login, kendaraan milik pelanggan, layanan yang terkait bengkel, dan tanggal/waktu yang bisa dipesan.
4. Slot hanya valid jika merupakan waktu mulai yang ditawarkan dan satu jam servis berakhir sebelum/tepat jam tutup.
5. Kapasitas berlaku bagi status aktif `Menunggu` dan `Diproses`; status `Selesai`/`Batal` tidak memblokir slot.
6. Identitas customer tidak boleh dipercaya dari body request; backend menggunakan principal JWT.
7. Admin bengkel tidak boleh membaca/mengubah booking atau jadwal bengkel lain.
8. Pelanggan hanya dapat membaca, membatalkan, atau menjadwalkan ulang booking miliknya.
9. Password tidak boleh dikirim dalam response atau disimpan plaintext.
10. Schema instalasi baru tidak menanam akun bersama/demo dengan password publik.
11. Riwayat booking bersifat permanen secara logis: penghapusan oleh admin/superadmin adalah soft-delete dan arsip tidak dihitung dalam kapasitas slot.

## 6. Non-goals / belum dijanjikan

- Pembayaran online, refund, invoice fiskal.
- Geolocation, peta, atau pencarian berdasarkan jarak.
- Penjadwalan resource mekanik/bay dan durasi variabel per servis.
- SLA availability, observability/alerting production, multi-tenant infrastructure.
- Push notification mobile atau delivery guarantee WhatsApp.
- Analytics operasional dengan definisi metrik yang disepakati.

Jangan membangun item di atas sebagai fakta produk tanpa persetujuan product owner.

## 7. Kriteria penerimaan fitur utama

### Authentication

- Registrasi tidak membuat akun aktif tanpa OTP valid.
- OTP salah, expired, terlalu banyak percobaan, dan provider gagal memiliki hasil error yang jelas.
- Login menghasilkan sesi yang sesuai kanal web/mobile; logout web menghapus cookie.
- Semua API privat menolak token tidak valid dan role yang tidak sesuai.

### Booking

- Pelanggan hanya dapat booking service/vehicle yang relasinya valid.
- Backend menolak tanggal lampau, slot di luar jadwal, dan kapasitas yang sudah penuh.
- Dua request konkurens tidak boleh melampaui kapasitas.
- Pelanggan tidak dapat mengakses booking user lain.
- Cancel/reschedule tidak berhasil setelah booking meninggalkan status `Menunggu`.
- UI web dan mobile menampilkan pesan error dari API secara bermakna.

### Admin dan data

- Admin hanya melihat dan mengubah entity dalam bengkel yang ditugaskan.
- Penghapusan data yang akan menghilangkan/merusak riwayat booking ditolak atau ditangani dengan aturan retensi yang disetujui.
- Perubahan schema mempunyai migration untuk DB existing dan definisi konsisten untuk instalasi baru.

## 8. Prioritas product/engineering berikutnya

Daftar ini adalah rekomendasi, bukan klaim fitur tersedia:

1. **P0 — Concurrency testing:** uji race/locking slot pada MySQL dan behavior deadlock.
2. **P0 — OTP production readiness:** storage bersama, invalidasi atomik, rate-limit per identitas/IP, dan observabilitas.
3. **P1 — Regression integration tests:** database disposable untuk ownership, role-scope, cancel/reschedule, dan kapasitas.
4. **P1 — UX availability parity:** test browser/device untuk web dan mobile, termasuk perubahan tanggal berulang, timezone lokal, slot kosong/full, dan offline.
5. **P2 — Jadwal yang lebih realistis:** konfirmasi durasi service, cutoff pembatalan, hari libur, dan kapasitas resource dengan bisnis.
6. **P2 — Operasional:** backup/restore runbook, migration version tracking, logging terstruktur, dan health/readiness endpoints.

## 9. Metrik yang disarankan (perlu baseline)

- Konversi: booking dimulai → berhasil dibuat.
- Kualitas kapasitas: jumlah booking di atas kapasitas (target 0).
- Keandalan: error rate API booking/auth dan keberhasilan delivery OTP.
- Operasional: booking dibatalkan, reschedule, no-show, dan penyelesaian per bengkel.
- Kualitas rilis: regresi akses lintas pelanggan/bengkel (target 0).

Definisi, sumber telemetry, dan target numerik harus disepakati sebelum metrik dipakai sebagai SLO.

## 10. Referensi implementasi

- Arsitektur dan trust boundaries: [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- Endpoint dan role: [docs/API_REFERENCE.md](./docs/API_REFERENCE.md)
- Tabel, SQL, migration, dan seed: [docs/DATABASE.md](./docs/DATABASE.md)
- Workflow AI/engineering: [docs/AI_CODING_GUIDE.md](./docs/AI_CODING_GUIDE.md)
