/**
 * Validasi awal di browser untuk kebijakan password backend.
 * Backend tetap menjadi sumber kebenaran; helper ini hanya memberi feedback lebih cepat.
 */
export const validatePasswordPolicy = (password) => {
  if (!password || typeof password !== "string") {
    return "Password wajib diisi!";
  }
  if (password.length < 8) {
    return "Password minimal 8 karakter!";
  }
  if (!/[A-Z]/.test(password)) {
    return "Password harus mengandung minimal 1 huruf besar!";
  }
  if (!/[a-z]/.test(password)) {
    return "Password harus mengandung minimal 1 huruf kecil!";
  }
  if (!/[0-9]/.test(password)) {
    return "Password harus mengandung minimal 1 angka!";
  }
  return null;
};
