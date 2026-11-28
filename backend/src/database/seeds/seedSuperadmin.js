import db from "../../shared/config/db.js";
import { hashPassword, validatePassword } from "../../shared/utils/helpers.js";

async function createSuperadmin() {
  try {
    const { SUPERADMIN_NAME: name, SUPERADMIN_WHATSAPP: whatsapp, SUPERADMIN_PASSWORD: password } = process.env;
    const role = "superadmin";

    if (!name || !whatsapp || !password) {
      throw new Error(
        "Set SUPERADMIN_NAME, SUPERADMIN_WHATSAPP, dan SUPERADMIN_PASSWORD sebelum menjalankan seed.",
      );
    }
    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) throw new Error(passwordCheck.message);

    console.log("Memeriksa akun Superadmin...");

    // Cek apakah nomor WhatsApp sudah terdaftar
    const [existing] = await db.query(
      "SELECT id FROM users WHERE whatsapp = ?",
      [whatsapp]
    );

    if (existing.length > 0) {
      console.log("Nomor WhatsApp sudah terdaftar!");
      return;
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Insert akun Superadmin
    await db.query(
      `INSERT INTO users (name, whatsapp, password, role)
       VALUES (?, ?, ?, ?)`,
      [name, whatsapp, hashedPassword, role]
    );

    console.log("================================");
    console.log("SUPERADMIN BERHASIL DIBUAT");
    console.log("================================");
    console.log("Nama     :", name);
    console.log("WhatsApp :", whatsapp);
    console.log("Role     :", role);
    console.log("================================");

  } catch (error) {
    console.error("Gagal membuat Superadmin:", error.message);
    process.exitCode = 1;
  } finally {
    if (typeof db.end === "function") {
      await db.end();
    }
  }
}

createSuperadmin();
