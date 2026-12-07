"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import "./admin.css";
import AdminSidebar from "./AdminSidebar";
import FoxyMascot from "@/components/dashboard/FoxyMascot";
import { ADMIN_FOXY_GREETING, adminFoxyReply } from "@/lib/foxyChat";
import AdminHeader from "./AdminHeader";
import { applyTheme, resolveTheme } from "@/components/dashboard/ThemeToggle";
import {
  MOCK_ADMIN_NOTICES_RESPONSE,
  MOCK_ADMIN_OVERVIEW_RESPONSE,
  MOCK_ADMIN_PROFILE_RESPONSE,
  MOCK_ADMIN_USERS_RESPONSE,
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

export default function AdminShell({
  children,
  fontClassName = "",
}: AdminShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Dùng lại cơ chế theme sáng/tối chung localStorage["kma-theme"] từ dashboard
  useIsomorphicLayoutEffect(() => {
    applyTheme(resolveTheme());
    return () => document.documentElement.removeAttribute("data-theme");
  }, []);

  // Khôi phục trạng thái thu gọn sidebar (≥1024px). Script trong app/admin/layout.tsx đã đặt
  // thuộc tính trên <html> trước khi vẽ; ở đây chỉ đồng bộ state cho nút « / ».
  useIsomorphicLayoutEffect(() => {
    const root = document.documentElement;
    const mql = window.matchMedia(COMPACT_DESKTOP_QUERY);
    const sync = () => {
      let collapsed = mql.matches;
      try {
        const stored = localStorage.getItem(SIDEBAR_STORAGE_KEY);
        if (stored === "1" || stored === "0") collapsed = stored === "1";
      } catch {
        /* localStorage không khả dụng */
      }
      root.dataset.adminSidebar = collapsed ? "collapsed" : "expanded";
      setSidebarCollapsed(collapsed);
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

  // Dữ liệu giả tài khoản quản trị (sau này thay bằng fetch /api/admin/me)
  const profile = MOCK_ADMIN_PROFILE_RESPONSE.data;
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
          <div className="admin-ticker" aria-hidden="true">
            <div className="admin-ticker-track">
              {[...tickerItems, ...tickerItems].map((text, idx) => (
                <span key={idx} className="admin-ticker-item">
                  {text}
                </span>
              ))}
            </div>
          </div>

          <AdminHeader
            profile={profile}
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
