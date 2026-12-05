# Login pelanggan dengan Google

1. Jalankan `database/migrations/20261205_google_customer_auth.sql` pada database `bengkel_db`.
2. Buat OAuth Client ID di Google Cloud untuk aplikasi frontend, lalu isi `GOOGLE_CLIENT_ID` pada `.env` backend. Jika frontend web dan mobile memakai client ID berbeda, pisahkan nilainya dengan koma.
3. Frontend mengirim ID token Google yang diterima setelah proses Sign in with Google:

   `POST /api/auth/google`

   ```json
   { "credential": "<Google ID token>" }
   ```

   Backend memverifikasi token dan audience ke Google. Email tidak digunakan untuk menghubungkan otomatis ke akun WhatsApp lama; pelanggan lama perlu memakai proses penautan yang terautentikasi.

Akun Google baru akan mendapat role `pelanggan`. Respons mengembalikan `needs_profile_completion: true` jika nomor WhatsApp belum diisi. Frontend dapat meminta pelanggan melengkapi nomor lewat `POST /api/users/profile/request-update-otp` dengan body `{ "whatsapp": "..." }`, lalu mengirim OTP ke `PUT /api/users/profile` dengan body `{ "otp": "..." }`. Nomor hanya disimpan setelah OTP benar.
