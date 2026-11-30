const USER_STORAGE_KEY = "user";
const LEGACY_USER_STORAGE_KEY = "user_session";

/**
 * Satu-satunya tempat membaca data sesi non-sensitif dari browser.
 * JWT tetap berada di cookie HttpOnly dan tidak pernah disimpan di sini.
 * Kunci lama dibaca sebagai fallback agar sesi yang sudah ada tidak langsung hilang.
 */
export function readStoredUser() {
  if (typeof window === "undefined") return null;

  for (const key of [USER_STORAGE_KEY, LEGACY_USER_STORAGE_KEY]) {
    const raw = window.localStorage.getItem(key);
    if (!raw) continue;

    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return parsed;
    } catch {
      window.localStorage.removeItem(key);
    }
  }

  return null;
}

export function storeUser(user) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  window.localStorage.removeItem(LEGACY_USER_STORAGE_KEY);
}

export function clearStoredUser() {
  if (typeof window === "undefined") return;
  [USER_STORAGE_KEY, LEGACY_USER_STORAGE_KEY].forEach((key) =>
    window.localStorage.removeItem(key),
  );
}
