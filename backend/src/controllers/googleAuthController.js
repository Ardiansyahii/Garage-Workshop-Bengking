const { OAuth2Client } = require("google-auth-library");
const db = require("../config/db");

const {
  createApplicationToken,
  formatAuthenticatedUser,
} = require("../utils/authToken");

// Query dipakai dua kali, jadi dijadikan konstanta
const FIND_USER_BY_GOOGLE_SQL = `
  SELECT
    u.id,
    u.name,
    u.whatsapp,
    u.role,
    u.bengkel_id
  FROM user_auth_providers p
  JOIN users u
    ON u.id = p.user_id
  WHERE
    p.provider = 'google'
    AND p.provider_id = ?
  LIMIT 1
`;

// Pesan error dari google-auth-library yang berarti token bermasalah
// (bukan error server), sehingga dibalas 401 dan bukan 500.
const GOOGLE_TOKEN_ERRORS = [
  "Wrong number of segments",
  "Invalid token",
  "Invalid JWT",
  "Token used too late",
  "Token used too early",
  "Wrong recipient",
  "Can't parse token envelope",
  "No pem found for envelope",
  "Invalid issuer",
];

exports.login = async (req, res, next) => {
  const credential = req.body?.credential;

  // Ambil satu atau beberapa Google Client ID dari .env
  // Contoh:
  // GOOGLE_CLIENT_ID=xxxxx.apps.googleusercontent.com
  //
  // Bisa juga:
  // GOOGLE_CLIENT_ID=client-web,client-android
  const clientIds = (process.env.GOOGLE_CLIENT_ID || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  // ==============================
  // VALIDASI CREDENTIAL
  // ==============================
  if (!credential) {
    return res.status(400).json({
      success: false,
      message: "ID token Google (credential) wajib dikirim.",
    });
  }

  // ==============================
  // VALIDASI GOOGLE CLIENT ID
  // ==============================
  if (clientIds.length === 0) {
    return res.status(503).json({
      success: false,
      message: "Login Google belum dikonfigurasi di server.",
    });
  }

  try {
    // ==============================
    // VERIFIKASI GOOGLE ID TOKEN
    // ==============================
    const client = new OAuth2Client();

    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: clientIds,
    });

    const payload = ticket.getPayload();

    if (!payload || !payload.sub) {
      return res.status(401).json({
        success: false,
        message: "Identitas Google tidak valid.",
      });
    }

    // ==============================
    // DATA DARI GOOGLE
    // ==============================
    const providerId = payload.sub;

    const email =
      payload.email_verified && payload.email ? payload.email : null;

    const customerName = String(payload.name || "Pelanggan Google").slice(
      0,
      100
    );

    // ==============================
    // CEK APAKAH GOOGLE ACCOUNT
    // SUDAH TERHUBUNG KE USER
    // ==============================
    let [providers] = await db.query(FIND_USER_BY_GOOGLE_SQL, [providerId]);

    // ==================================================
    // JIKA BELUM ADA -> BUAT USER PELANGGAN BARU
    // ==================================================
    if (providers.length === 0) {
      const connection = await db.getConnection();

      try {
        await connection.beginTransaction();

        // ------------------------------
        // INSERT USER
        // ------------------------------
        const [insertUser] = await connection.query(
          `
          INSERT INTO users
            (name, whatsapp, password, role)
          VALUES
            (?, NULL, NULL, 'pelanggan')
          `,
          [customerName]
        );

        const userId = insertUser.insertId;

        // ------------------------------
        // INSERT GOOGLE PROVIDER
        // ------------------------------
        await connection.query(
          `
          INSERT INTO user_auth_providers
            (user_id, provider, provider_id, email)
          VALUES
            (?, 'google', ?, ?)
          `,
          [userId, providerId, email]
        );

        await connection.commit();

        // Data user setelah berhasil dibuat
        providers = [
          {
            id: userId,
            name: customerName,
            whatsapp: null,
            role: "pelanggan",
            bengkel_id: null,
          },
        ];
      } catch (error) {
        await connection.rollback();

        // Bisa terjadi jika dua request login Google
        // datang hampir bersamaan.
        if (error.code !== "ER_DUP_ENTRY") {
          throw error;
        }

        // Coba ambil lagi user yang baru saja dibuat
        [providers] = await db.query(FIND_USER_BY_GOOGLE_SQL, [providerId]);

        if (providers.length === 0) {
          throw error;
        }
      } finally {
        connection.release();
      }
    }

    // ==============================
    // AMBIL DATA USER
    // ==============================
    const user = providers[0];

    // ==============================
    // GOOGLE LOGIN HANYA PELANGGAN
    // ==============================
    if (user.role !== "pelanggan") {
      return res.status(403).json({
        success: false,
        message: "Login Google hanya tersedia untuk akun pelanggan.",
      });
    }

    // ==============================
    // UPDATE EMAIL GOOGLE
    // (hanya jika Google mengirim email terverifikasi,
    //  agar email lama tidak tertimpa NULL)
    // ==============================
    if (email) {
      await db.query(
        `
        UPDATE user_auth_providers
        SET email = ?
        WHERE
          provider = 'google'
          AND provider_id = ?
        `,
        [email, providerId]
      );
    }

    // ==============================
    // BUAT APPLICATION TOKEN / JWT
    // ==============================
    const token = createApplicationToken(user);

    // ==============================
    // FORMAT USER
    // ==============================
    const authenticatedUser = formatAuthenticatedUser(user);

    // ==============================
    // RESPONSE
    // ==============================
    return res.status(200).json({
      success: true,
      message: "Login Google berhasil.",
      token,
      user: authenticatedUser,
    });
  } catch (error) {
    console.error("Google Login Error:", error);

    const msg = error.message || "";

    // ==============================
    // TOKEN GOOGLE INVALID -> 401
    // ==============================
    if (GOOGLE_TOKEN_ERRORS.some((text) => msg.includes(text))) {
      return res.status(401).json({
        success: false,
        message: `Verifikasi token Google gagal: ${msg}`,
      });
    }

    // ==============================
    // ERROR DATABASE / SERVER -> 500
    // Pesan asli hanya ditampilkan saat development
    // supaya mudah dilacak (mis. ER_BAD_NULL_ERROR,
    // ER_NO_SUCH_TABLE, secretOrPrivateKey must have a value).
    // ==============================
    if (process.env.NODE_ENV !== "production") {
      return res.status(500).json({
        success: false,
        message: `Server error: ${error.code ? error.code + " - " : ""}${msg}`,
      });
    }

    // Production: teruskan ke error handler Express
    return next(error);
  }
};