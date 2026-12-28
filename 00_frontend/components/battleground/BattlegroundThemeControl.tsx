"use client";

import { useEffect, useLayoutEffect } from "react";
import ThemeToggle, {
  applyTheme,
  resolveTheme,
} from "@/components/dashboard/ThemeToggle";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

// Đồng bộ giao diện sáng/tối chung (kma-theme) cho trang /battleground và hiện nút chuyển đổi
export default function BattlegroundThemeControl() {
  useIsomorphicLayoutEffect(() => {
    applyTheme(resolveTheme());
    return () => {
      document.documentElement.removeAttribute("data-theme");
    };
  }, []);

  return <ThemeToggle />;
}
