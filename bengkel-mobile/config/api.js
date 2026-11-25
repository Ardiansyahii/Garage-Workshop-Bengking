import { Platform } from "react-native";

// Base URL backend Express (port default 4000)
// Ganti '10.0.2.2' jika menggunakan HP fisik via Expo Go dengan IP Wi-Fi laptop kamu
const API_URL = Platform.select({
  web: "http://localhost:4000",
  android: "http://10.0.2.2:4000", // Emulator Android
  ios: "http://localhost:4000",
  default: "http://10.0.2.2:4000",
});

export const API_BASE_URL = `${API_URL}/api`;
export default API_URL;
