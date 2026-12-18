"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { usePathname } from "next/navigation";
import "./admin.css";
import AdminSidebar from "./AdminSidebar";
import FoxyMascot from "@/components/dashboard/FoxyMascot";
import { ADMIN_FOXY_GREETING, adminFoxyReply } from "@/lib/foxyChat";
import AdminHeader from "./AdminHeader";
import { useAdminUser } from "./AdminAuthGuard";
import { applyTheme, resolveTheme } from "@/components/dashboard/ThemeToggle";
import {
  MOCK_ADMIN_NOTICES_RESPONSE,
  MOCK_ADMIN_OVERVIEW_RESPONSE,
  MOCK_ADMIN_USERS_RESPONSE,
  type AdminProfile,
} from "@/lib/mock/admin";

/**
 * Khung giao diện bọc toàn bộ các trang trong /admin.
 * Quản lý trạng thái đóng/mở sidebar trên màn hình nhỏ, đồng bộ theme kma-theme
 * và hiển thị dải ticker thông số hệ thống phía trên nội dung.
 */

interface AdminShellProps {
  children: React.ReactNode;
  fontClassName?: string;
}

const SIDEBAR_STORAGE_KEY = "kma-sidebar-admin";
const COMPACT_DESKTOP_QUERY = "(min-width: 1024px) and (max-width: 1279px)";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

function readSidebarCollapsedPreference(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const stored = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (stored === "1") return true;
    if (stored === "0") return false;
  } catch {
    /* localStorage không khả dụng */
  }
  return window.matchMedia(COMPACT_DESKTOP_QUERY).matches;
}

/** Các trang quản trị đã nối API thật (không hiện dải ticker và nhãn dữ liệu mẫu). */
function isRealApiAdminRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  const normalized =
    pathname.endsWith("/") && pathname.length > 1
      ? pathname.slice(0, -1)
      : pathname;
  // Thang điểm (tab trong /admin/courses) vẫn là bảng tham chiếu chỉ đọc, không cần nhãn "rời trang là mất"
  const realRoutes = ["/admin/users", "/admin/news", "/admin/library", "/admin/courses", "/admin/schedule"];
  return (
    normalized === "/admin" ||
    realRoutes.some((route) => normalized === route || normalized.startsWith(route + "/"))
  );
}

function getAdminAvatarInitials(fullName: string, email: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length > 0) {
    return words
      .slice(-2)
      .map((word) => Array.from(word)[0] ?? "")
      .join("")
      .toLocaleUpperCase("vi-VN");
  }
  const emailFirst = Array.from(email.trim())[0] ?? "";
  return emailFirst ? emailFirst.toLocaleUpperCase("vi-VN") : "—";
}

export default function AdminShell({
  children,
  fontClassName = "",
}: AdminShellProps) {
  const pathname = usePathname();
  const adminUser = useAdminUser();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    readSidebarCollapsedPreference,
  );
  const showMockChrome = !isRealApiAdminRoute(pathname);

  // Dùng lại cơ chế theme sáng/tối chung localStorage["kma-theme"] từ dashboard
  useIsomorphicLayoutEffect(() => {
    applyTheme(resolveTheme());
    return () => document.documentElement.removeAttribute("data-theme");
  }, []);

  // Khôi phục và áp trạng thái thu gọn sidebar (≥1024px) trước khi paint
  useIsomorphicLayoutEffect(() => {
    const root = document.documentElement;
    const mql = window.matchMedia(COMPACT_DESKTOP_QUERY);
    const sync = () => {
      const collapsed = readSidebarCollapsedPreference();
      root.dataset.adminSidebar = collapsed ? "collapsed" : "expanded";
      setSidebarCollapsed((prev) => (prev === collapsed ? prev : collapsed));
    };
    sync();
    mql.addEventListener("change", sync);
    return () => {
      mql.removeEventListener("change", sync);
      delete root.dataset.adminSidebar;
    };
  }, []);

  function handleToggleSidebar() {
    const next = !sidebarCollapsed;
    setSidebarCollapsed(next);
    document.documentElement.dataset.adminSidebar = next ? "collapsed" : "expanded";
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
    } catch {
      /* bỏ qua nếu không lưu được */
    }
  }

  // Dựng profile thật từ dữ liệu GET /auth/me do AdminAuthGuard truyền qua context
  const fullName = adminUser?.full_name ?? "";
  const email = adminUser?.email ?? "";
  const profile: AdminProfile = {
    id: adminUser ? String(adminUser.id) : "",
    fullName,
    email,
    roleLabel: adminUser?.role === "admin" ? "Quản trị viên" : (adminUser?.role ?? ""),
    avatarInitials: getAdminAvatarInitials(fullName, email),
  };
  // TODO: ticker vẫn đang đọc số liệu mẫu cho tới khi nối đủ các tab tin tức / lịch lớp / thư viện
  const overview = MOCK_ADMIN_OVERVIEW_RESPONSE.data;
  const noticeCount = MOCK_ADMIN_NOTICES_RESPONSE.data.length;
  const users = MOCK_ADMIN_USERS_RESPONSE.data;
  const lockedCount = users.filter((u) => u.status === "locked").length;

  // Cùng nguồn với các trang danh sách để số trên ticker khớp số trong bảng
  const tickerItems = [
    `● ${overview.pendingDocumentsCount} tài liệu chờ duyệt`,
    `✱ ${noticeCount} thông báo nghỉ / đổi phòng`,
    `● ${overview.fetchedNewsCount} bài viết`,
    `✱ ${users.length} tài khoản mẫu`,
    `● ${lockedCount} tài khoản đang khóa`,
    "✱ Dữ liệu mẫu, rời trang là mất",
  ];

  return (
    <div className={`admin-root ${fontClassName}`.trim()} lang="vi">
      <div className="admin-layout">
        <AdminSidebar
          isOpen={sidebarOpen}
          collapsed={sidebarCollapsed}
          onToggleCollapsed={handleToggleSidebar}
          onClose={() => setSidebarOpen(false)}
        />

        {sidebarOpen && (
          <div
            className="admin-backdrop"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        <div className="admin-main-col">
          {showMockChrome && (
            <div className="admin-ticker" aria-hidden="true">
              <div className="admin-ticker-track">
                {[...tickerItems, ...tickerItems].map((text, idx) => (
                  <span key={idx} className="admin-ticker-item">
                    {text}
                  </span>
                ))}
              </div>
            </div>
          )}

          <AdminHeader
            profile={profile}
            showMockLabel={showMockChrome}
            onOpenMenu={() => setSidebarOpen(true)}
          />
          <main className="admin-content">{children}</main>
          <FoxyMascot
            greeting={ADMIN_FOXY_GREETING}
            reply={adminFoxyReply}
            placeholder="Hỏi Foxy về duyệt tài liệu, tin tức…"
          />
        </div>
      </div>
    </div>
  );
}
