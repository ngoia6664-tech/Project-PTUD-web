"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

export const THEME_KEY = "kma-theme";
type Theme = "light" | "dark";
const EVENT = "kma-theme-change";

/** Đọc theme đã lưu (mặc định light; theo hệ thống chỉ khi chưa lưu gì). */
export function resolveTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    /* localStorage bị chặn: dùng mặc định */
  }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

const getTheme = (): Theme =>
  document.documentElement.dataset.theme === "dark" ? "dark" : "light";

export default function ThemeToggle() {
  // Snapshot server = light để hydrate khớp; client cập nhật ngay sau khi Shell áp theme
  const theme = useSyncExternalStore<Theme>(subscribe, getTheme, () => "light");
  const next: Theme = theme === "dark" ? "light" : "dark";

  function toggle() {
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* không lưu được vẫn đổi theme cho phiên này */
    }
    applyTheme(next);
  }

  return (
    <button
      type="button"
      className="dash-theme-btn"
      onClick={toggle}
      aria-label={next === "dark" ? "Chuyển sang giao diện tối" : "Chuyển sang giao diện sáng"}
      title={next === "dark" ? "Giao diện tối" : "Giao diện sáng"}
    >
      {theme === "dark" ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
      <span>{theme === "dark" ? "Sáng" : "Tối"}</span>
    </button>
  );
}
