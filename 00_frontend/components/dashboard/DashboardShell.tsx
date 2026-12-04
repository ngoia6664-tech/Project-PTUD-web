"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import "./dashboard.css";
import "./pixel-tokens.css";
import "./pixel-details.css";
import FoxyMascot from "./FoxyMascot";
import PixelBackground from "./PixelBackground";
import DashboardNavbar, { type NavbarUser } from "./DashboardNavbar";
import { applyTheme, resolveTheme } from "./ThemeToggle";
import { apiFetch, clearAuthToken } from "@/lib/api";
import { MOCK_NEWS_RESPONSE } from "@/lib/mock/dashboard";

/**
 * Khung giao diện bọc toàn bộ các trang trong /dashboard.
 * - Gọi GET /auth/me khi vào khu vực sinh viên để xác thực phiên (gặp 401 tự xóa token và về /login)
 *   và lấy thông tin sinh viên thật hiển thị trên Navbar.
 */

interface DashboardShellProps {
  children: React.ReactNode;
  fontClassName?: string;
}

interface AuthMeResponse {
  ok?: boolean;
  user?: {
    id: number | string;
    student_code?: string;
    full_name?: string;
    email?: string;
    major?: string;
    class_name?: string;
    admission_year?: number;
    role?: string;
  };
}

function getAvatarInitials(fullName?: string): string {
  const trimmed = (fullName ?? "").trim();
  if (!trimmed) return "—";
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export default function DashboardShell({
  children,
  fontClassName = "",
}: DashboardShellProps) {
  const [navbarUser, setNavbarUser] = useState<NavbarUser | null>(null);

  // Áp theme lên <html> trước khi paint; rời dashboard thì gỡ để trang khác không bị ảnh hưởng
  useIsomorphicLayoutEffect(() => {
    applyTheme(resolveTheme());
    return () => document.documentElement.removeAttribute("data-theme");
  }, []);

  useEffect(() => {
    let mounted = true;
    apiFetch<AuthMeResponse>("/auth/me", { method: "GET" })
      .then((res) => {
        if (!mounted || !res?.user) return;
        const u = res.user;
        const fullName = u.full_name?.trim() || "";
        setNavbarUser({
          fullName,
          studentCode: u.student_code?.trim() || "",
          className: u.class_name?.trim() || "",
          avatarInitials: getAvatarInitials(fullName),
        });
      })
      .catch(() => {
        if (!mounted) return;
        setNavbarUser(null);
      });
    return () => {
      mounted = false;
      setNavbarUser(null);
    };
  }, []);

  function handleLogout() {
    clearAuthToken();
    setNavbarUser(null);
    if (typeof window !== "undefined") {
      window.location.replace("/login");
    }
  }

  const unreadNewsCount = MOCK_NEWS_RESPONSE.data.filter(
    (item) => !item.isRead,
  ).length;

  return (
    <div className={`dash-root ${fontClassName}`.trim()} lang="vi">
      <PixelBackground />
      <DashboardNavbar
        user={navbarUser}
        unreadNewsCount={unreadNewsCount}
        onLogout={handleLogout}
      />
      {children}
      <FoxyMascot />
    </div>
  );
}
