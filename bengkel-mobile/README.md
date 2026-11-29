# BengkelKu Mobile

Aplikasi pelanggan berbasis Expo/React Native untuk BengkelKu. Aplikasi menggunakan backend REST API yang sama dengan web; konfigurasi URL API ada di `config/api.js`.

## Menjalankan lokal

```powershell
npm ci
npm start
```

Pilih Android/iOS emulator atau web dari Expo CLI. Android emulator menggunakan `10.0.2.2` untuk mengakses host lokal; perangkat fisik harus menggunakan alamat IP komputer yang dapat dijangkau di jaringan yang sama. Pastikan backend dan MySQL berjalan terlebih dahulu.

## Sesi dan role

- Token native disimpan melalui Expo SecureStore; pada web, token memakai `sessionStorage`.
- Data profil tersimpan di AsyncStorage dan token lama dimigrasikan saat sesi dibaca.
- Login admin bengkel dan superadmin diarahkan ke portal web; mobile hanya untuk pelanggan.
- Respons `401` menghapus sesi yang tidak valid. `403` menunjukkan akses ditolak dan tidak dianggap sebagai sesi kedaluwarsa.

## Booking

Pelanggan dapat membuat booking, melihat status aktual, dan membatalkan atau mengubah jadwal hanya saat status `Menunggu`. Pembatalan dan reschedule langsung berlaku; keduanya meminta alasan maksimal 500 karakter. API/backend tetap menjadi sumber kebenaran atas kelayakan slot dan transisi status.

## Validasi

```powershell
npm run lint
```

Dokumentasi project dan kontrak endpoint terdapat di root `README.md` serta `docs/API_REFERENCE.md`. Jangan menyimpan secret atau token di konfigurasi mobile.
