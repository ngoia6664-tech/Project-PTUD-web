"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import "./admin.css";
import AdminSidebar from "./AdminSidebar";
import AdminHeader from "./AdminHeader";
import { applyTheme, resolveTheme } from "@/components/dashboard/ThemeToggle";
import {
  MOCK_ADMIN_NOTICES_RESPONSE,
  MOCK_ADMIN_OVERVIEW_RESPONSE,
  MOCK_ADMIN_PROFILE_RESPONSE,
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

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export default function AdminShell({
  children,
  fontClassName = "",
}: AdminShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Dùng lại cơ chế theme sáng/tối chung localStorage["kma-theme"] từ dashboard
  useIsomorphicLayoutEffect(() => {
    applyTheme(resolveTheme());
    return () => document.documentElement.removeAttribute("data-theme");
  }, []);

  // Dữ liệu giả tài khoản quản trị (sau này thay bằng fetch /api/admin/me)
  const profile = MOCK_ADMIN_PROFILE_RESPONSE.data;
  const overview = MOCK_ADMIN_OVERVIEW_RESPONSE.data;
  const noticeCount = MOCK_ADMIN_NOTICES_RESPONSE.data.length;

  const tickerItems = [
    `● ${overview.pendingDocumentsCount} tài liệu chờ duyệt`,
    `✱ ${noticeCount} thông báo nghỉ / đổi phòng tuần này`,
    `● ${overview.fetchedNewsCount} tin kéo về gần đây`,
    `✱ +${overview.newUsersThisMonth} tài khoản mới tháng này`,
    "● Đồng bộ nguồn tin lúc 07:30",
    `✱ ${overview.totalUsers.toLocaleString("vi-VN")} người dùng`,
  ];

  return (
    <div className={`admin-root ${fontClassName}`.trim()} lang="vi">
      <div className="admin-layout">
        <AdminSidebar
          isOpen={sidebarOpen}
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
        </div>
      </div>
    </div>
  );
}
