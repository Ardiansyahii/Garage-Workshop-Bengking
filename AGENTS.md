# Panduan untuk AI coding agent

Instruksi ini berlaku untuk seluruh repository. Ikuti juga permintaan eksplisit user; bila ada konflik, jangan melakukan perubahan destruktif atau memperluas scope tanpa persetujuan.

## Sebelum mengubah kode

1. Baca `README.md`, `PRD.md`, dan dokumen terkait di `docs/`.
2. Periksa `git status --short --branch` dan `git diff`. Worktree dapat berisi perubahan user; jangan reset, checkout, menghapus, atau menimpa perubahan yang bukan bagian tugas.
3. Trace perilaku dari UI → API route → controller → query/schema sebelum mengubah kontrak.
4. Cari helper, pola, dan call site yang sudah ada sebelum menambah implementasi baru.
5. Jika tujuan atau perilaku produk tidak jelas dan ada beberapa opsi yang berdampak, tanyakan user sebelum memilih.

## Aturan implementasi

- Buat perubahan terkecil yang memperbaiki akar masalah. Jangan menyisipkan refactor atau cleanup yang tidak diminta.
- Pertahankan teks UI dalam Bahasa Indonesia dan pola styling/komponen yang dipakai di area tersebut.
- Semua query SQL menggunakan parameter binding; jangan membangun query dari input user kecuali fragmen SQL statis yang dipilih dari role/allowlist.
- Jangan mempercayai `user_id`, `bengkel_id`, role, status, harga, atau nilai pemilik dari client. Tentukan scope dari JWT dan validasi relasi di server.
- Otorisasi harus ditegakkan di backend. `bengkel-app/src/proxy.js` hanya membantu routing UI; bukan boundary keamanan API.
- Web memakai rewrite same-origin dan cookie `auth_token` HttpOnly. Jangan membaca/menyimpan JWT web di localStorage atau menambahkan token ke `NEXT_PUBLIC_*`.
- Mobile memakai Authorization Bearer token melalui helper mobile. Jaga kontrak mobile saat mengubah login/API.
- Error API harus dapat ditindaklanjuti; jangan menyembunyikan error dengan empty success, broad catch tanpa logging, atau status 200 untuk kegagalan.
- Jangan menggunakan `dangerouslySetInnerHTML` atau menyisipkan input dinamis ke HTML dialog tanpa escaping yang tepat.
- Jangan menaruh secret, kredensial default, token, data pribadi, atau fixture berisi rahasia di repository.
- Jangan menjalankan SQL yang menghapus/mengubah data existing tanpa eksplisit diminta. Full schema ditujukan untuk DB baru.

## Database dan booking

- Schema kanonis instalasi baru: `backend/src/database/migrations/full_schema.sql`.
- Migration database existing disimpan terpisah di `backend/src/database/migrations/`.
- Jika tabel/kolom/relasi berubah, cek migration, full schema, controller, frontend web, mobile, dan dokumentasi.
- Aturan slot yang disetujui: slot satu jam, kapasitas default 3 per bengkel/hari jadwal; kapasitas bisa diatur pada jadwal. Evaluasi transaksi/locking untuk konkurensi.
- Pembatalan dan reschedule pelanggan berlaku langsung hanya pada status `Menunggu`. Jangan mengubah status transition tanpa kebutuhan produk yang jelas.
- Jangan menghapus riwayat booking melalui cascade atau deletion tidak sengaja; pakai soft-delete/retention policy bila kelak diperlukan dan disetujui.

## Validasi yang diharapkan

Jalankan command dari package directory yang tepat:

```powershell
# backend
cd backend
npm test

# web
cd ..\bengkel-app
npm run lint
npm run build

# mobile (jika tersedia dan relevan)
cd ..\bengkel-mobile
npm run lint
```

Tambahkan tes yang fokus pada behavior baru/bug yang diperbaiki. Jika test/build memerlukan layanan MySQL, WhatsApp, browser, atau device yang tidak tersedia, nyatakan batas validasi dengan jelas—jangan menyebutnya sudah teruji.

## Hasil kerja

- Ringkas perubahan dan alasan.
- Cantumkan command validasi dan hasil aktualnya.
- Sebutkan migration/konfigurasi yang perlu dijalankan user.
- Jangan membuat commit kecuali diminta.
