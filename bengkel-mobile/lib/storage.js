import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const TOKEN_KEY = "auth_token";
const LEGACY_TOKEN_KEY = "token";
const USER_KEY = "user";
const LEGACY_USER_KEY = "user_session";

const getSessionStorage = () => {
  if (!globalThis.sessionStorage) {
    throw new Error("Penyimpanan sesi browser tidak tersedia.");
  }
  return globalThis.sessionStorage;
};

export const getToken = async () => {
  if (Platform.OS === "web") {
    const storage = getSessionStorage();
    const storedToken = storage.getItem(TOKEN_KEY);
    if (storedToken) return storedToken;

    const legacyToken =
      (await AsyncStorage.getItem(TOKEN_KEY)) ||
      (await AsyncStorage.getItem(LEGACY_TOKEN_KEY));
    if (!legacyToken) return null;

    storage.setItem(TOKEN_KEY, legacyToken);
    await AsyncStorage.multiRemove([TOKEN_KEY, LEGACY_TOKEN_KEY]);
    return legacyToken;
  }

  const storedToken = await SecureStore.getItemAsync(TOKEN_KEY);
  if (storedToken) return storedToken;

  const legacyToken =
    (await AsyncStorage.getItem(TOKEN_KEY)) ||
    (await AsyncStorage.getItem(LEGACY_TOKEN_KEY));
  if (!legacyToken) return null;

  await SecureStore.setItemAsync(TOKEN_KEY, legacyToken);
  await AsyncStorage.multiRemove([TOKEN_KEY, LEGACY_TOKEN_KEY]);
  return legacyToken;
};

export const setToken = async (token) => {
  if (typeof token !== "string" || !token) {
    throw new Error("Token autentikasi tidak valid.");
  }

  if (Platform.OS === "web") {
    getSessionStorage().setItem(TOKEN_KEY, token);
  } else {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  }
  await AsyncStorage.multiRemove([TOKEN_KEY, LEGACY_TOKEN_KEY]);
};

export const removeToken = async () => {
  if (Platform.OS === "web") {
    getSessionStorage().removeItem(TOKEN_KEY);
  } else {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  }
  await AsyncStorage.multiRemove([TOKEN_KEY, LEGACY_TOKEN_KEY]);
};

export const getUser = async () => {
  const raw =
    (await AsyncStorage.getItem(USER_KEY)) ||
    (await AsyncStorage.getItem(LEGACY_USER_KEY));
  return raw ? JSON.parse(raw) : null;
};

export const setUser = async (userData) => {
  const serializedUser = JSON.stringify(userData);
  await AsyncStorage.multiSet([
    [USER_KEY, serializedUser],
    [LEGACY_USER_KEY, serializedUser],
  ]);
};

export const removeUser = async () => {
  await AsyncStorage.multiRemove([USER_KEY, LEGACY_USER_KEY]);
  if (Platform.OS !== "web") {
    await SecureStore.deleteItemAsync(USER_KEY);
  }
};

export const clearSession = async () => {
  await Promise.all([removeToken(), removeUser()]);
};
