"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Menu, Moon, ShieldCheck, Sun } from "lucide-react";
import { applyTheme, THEME_KEY } from "@/components/dashboard/ThemeToggle";
import type { AdminProfile } from "@/lib/mock/admin";

/**
 * Thanh Header trên cùng của khu vực /admin.
 * Hiển thị tên màn hình quản trị hiện tại, nút mở drawer trên màn hình nhỏ,
 * nút chuyển chế độ sáng/tối (dùng chung kma-theme) và thẻ quản trị viên.
 */

interface AdminHeaderProps {
  profile: AdminProfile;
  onOpenMenu: () => void;
}

type Theme = "light" | "dark";
const THEME_EVENT = "kma-theme-change";

function subscribeTheme(cb: () => void) {
  window.addEventListener(THEME_EVENT, cb);
  return () => window.removeEventListener(THEME_EVENT, cb);
}

const getTheme = (): Theme =>
  document.documentElement.dataset.theme === "dark" ? "dark" : "light";

const ADMIN_ROUTE_META: Record<string, { title: string; subtitle: string }> = {
  "/admin": {
    title: "Tổng quan quản trị",
    subtitle: "Theo dõi người dùng, lượng tin kéo về và kho tài liệu KMA Overall",
  },
  "/admin/news": {
    title: "Quản lý tin tức & nguồn tin",
    subtitle: "Bật/tắt hiển thị, ghim bài, gắn loại và cấu hình chu kỳ kéo tin",
  },
  "/admin/schedule": {
    title: "Quản lý lịch học chung",
    subtitle: "Lịch theo lớp/học phần, nhập CSV và soạn thông báo nghỉ/dạy bù",
  },
  "/admin/users": {
    title: "Quản lý người dùng",
    subtitle: "Tìm kiếm, lọc vai trò, khóa/mở tài khoản và phân quyền",
  },
  "/admin/courses": {
    title: "Môn học và chương trình đào tạo",
    subtitle: "Thêm, chỉnh sửa học phần, tín chỉ và phân kỳ theo ngành",
  },
  "/admin/library": {
    title: "Quản lý thư viện tài liệu",
    subtitle: "Tải lên tài liệu chính thức, duyệt bài sinh viên đóng góp hoặc gỡ bỏ",
  },
  "/admin/grading": {
    title: "Cấu hình thang điểm KMA",
    subtitle: "Chỉnh sửa bảng quy đổi điểm chữ, thang 4 và thang 10",
  },
};

export default function AdminHeader({
  profile,
  onOpenMenu,
}: AdminHeaderProps) {
  const pathname = usePathname();
  const meta = ADMIN_ROUTE_META[pathname] ?? ADMIN_ROUTE_META["/admin"];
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

        <div className="admin-header-meta">
          <h1 className="admin-header-title">{meta.title}</h1>
          <p className="admin-header-sub">{meta.subtitle}</p>
        </div>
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

        <span className="admin-badge admin-badge--crimson-soft admin-header-role-pill">
          <ShieldCheck size={13} strokeWidth={2.4} />
          {profile.roleLabel}
        </span>

        <div className="admin-user-chip">
          <span className="admin-avatar">{profile.avatarInitials}</span>
          <div className="admin-user-meta">
            <strong className="admin-user-name">{profile.fullName}</strong>
            <span className="admin-user-email">{profile.email}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
