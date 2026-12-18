"use client";

import { useSyncExternalStore } from "react";
import { Database, LogOut, Menu, Moon, Sun } from "lucide-react";
import { applyTheme, THEME_KEY } from "@/components/dashboard/ThemeToggle";
import { clearAuthToken } from "@/lib/api";
import type { AdminProfile } from "@/lib/mock/admin";

/**
 * Thanh Header trên cùng của khu vực /admin.
 * Nhãn "dữ liệu mẫu" (tiêu đề trang nằm ở AdminPageHead), nút mở drawer trên màn hình nhỏ,
 * nút chuyển chế độ sáng/tối (dùng chung kma-theme) và thẻ quản trị viên.
 */

interface AdminHeaderProps {
  profile: AdminProfile;
  onOpenMenu: () => void;
  showMockLabel?: boolean;
}

type Theme = "light" | "dark";
const THEME_EVENT = "kma-theme-change";

function subscribeTheme(cb: () => void) {
  window.addEventListener(THEME_EVENT, cb);
  return () => window.removeEventListener(THEME_EVENT, cb);
}

const getTheme = (): Theme =>
  document.documentElement.dataset.theme === "dark" ? "dark" : "light";

export default function AdminHeader({
  profile,
  onOpenMenu,
  showMockLabel = false,
}: AdminHeaderProps) {
  const theme = useSyncExternalStore<Theme>(subscribeTheme, getTheme, () => "light");
  const nextTheme: Theme = theme === "dark" ? "light" : "dark";

  function handleToggleTheme() {
    try {
      localStorage.setItem(THEME_KEY, nextTheme);
    } catch {
      /* localStorage bị chặn vẫn đổi theme cho phiên hiện tại */
    }
    applyTheme(nextTheme);
  }

  // Giống nút Đăng xuất bên dashboard: xóa token rồi về trang đăng nhập
  function handleLogout() {
    clearAuthToken();
    window.location.replace("/login");
  }

  return (
    <header className="admin-header">
      <div className="admin-header-left">
        <button
          type="button"
          className="admin-menu-btn"
          onClick={onOpenMenu}
          aria-label="Mở menu quản trị"
        >
          <Menu size={20} strokeWidth={2.5} />
        </button>

        {showMockLabel && (
          <span className="admin-mock-label">
            <Database size={14} strokeWidth={2.4} aria-hidden="true" />
            Dữ liệu mẫu, rời trang là mất
          </span>
        )}
      </div>

      <div className="admin-header-right">
        <button
          type="button"
          className="admin-icon-btn"
          onClick={handleToggleTheme}
          aria-label={
            nextTheme === "dark"
              ? "Chuyển sang giao diện tối"
              : "Chuyển sang giao diện sáng"
          }
          title={nextTheme === "dark" ? "Chế độ tối" : "Chế độ sáng"}
        >
          {theme === "dark" ? (
            <Sun size={18} strokeWidth={2.4} aria-hidden="true" />
          ) : (
            <Moon size={18} strokeWidth={2.4} aria-hidden="true" />
          )}
        </button>

        <div
          className="admin-user-chip"
          title={[profile.fullName, profile.roleLabel, profile.email]
            .filter(Boolean)
            .join(" · ")}
        >
          <span className="admin-avatar">{profile.avatarInitials}</span>
          <div className="admin-user-meta">
            <strong className="admin-user-name">{profile.fullName}</strong>
            {profile.email && (
              <span className="admin-user-email">{profile.email}</span>
            )}
            {profile.roleLabel && (
              <span className="admin-user-role">{profile.roleLabel}</span>
            )}
          </div>
        </div>

        <button
          type="button"
          className="admin-icon-btn"
          onClick={handleLogout}
          aria-label="Đăng xuất"
          title="Đăng xuất"
        >
          <LogOut size={18} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
