const bcrypt = require("bcryptjs");

const password = process.env.PASSWORD_TO_HASH;

async function generateHash() {
  try {
    if (!password) {
      throw new Error("Set PASSWORD_TO_HASH before generating a hash.");
    }
    const hash = await bcrypt.hash(password, 10);

    console.log("=================================");
    console.log("Hash Password :", hash);
    console.log("=================================");
  } catch (error) {
    console.error("Terjadi kesalahan:", error);
  }
}

generateHash();
