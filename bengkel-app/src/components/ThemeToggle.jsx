"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

const THEME_KEY = "bengkelku-theme";
const THEME_EVENT = "bengkelku-theme-change";

function subscribe(callback) {
  window.addEventListener(THEME_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(THEME_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

const getSnapshot = () => document.documentElement.classList.contains("light");
const getServerSnapshot = () => false;

function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === "light") {
    root.classList.add("light");
    localStorage.setItem(THEME_KEY, "light");
  } else {
    root.classList.remove("light");
    localStorage.setItem(THEME_KEY, "dark");
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}

export default function ThemeToggle() {
  const isLight = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  const toggle = () => {
    applyTheme(isLight ? "dark" : "light");
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isLight ? "Mode gelap" : "Mode terang"}
      className="fixed bottom-20 right-4 z-[100] flex h-12 w-12 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900/90 text-zinc-300 shadow-lg shadow-black/40 backdrop-blur transition-all duration-300 hover:scale-105 hover:border-red-600 hover:text-red-500 hover:shadow-red-600/30"
    >
      {isLight ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
    </button>
  );
}
