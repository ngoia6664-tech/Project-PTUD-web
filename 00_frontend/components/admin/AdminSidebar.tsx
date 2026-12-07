"use client";

import {
  type MouseEvent as ReactMouseEvent,
  useCallback,
  useState,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  BookOpen,
  CalendarDays,
  FolderKanban,
  Home,
  LayoutDashboard,
  Newspaper,
  ChevronsLeft,
  ChevronsRight,
  Users,
  X,
} from "lucide-react";
import { MOCK_ADMIN_OVERVIEW_RESPONSE } from "@/lib/mock/admin";

/**
 * Thanh sidebar trái của khu vực Quản trị (/admin):
 * - 7 mục điều hướng quản trị có aria-current="page" với ô icon vuông và mục active nghiêng nhẹ.
 * - Thẻ MẸO kèm linh vật Foxy ở đáy sidebar.
 * - Dưới 1024px thu gọn thành ngăn kéo (drawer).
 */

interface AdminSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
}

// 6 mục; /admin/grading chuyển hướng sang tab Thang điểm của Học vụ nên tính chung mục Học vụ
const ADMIN_NAV_ITEMS = [
  { href: "/admin", label: "Tổng quan", icon: LayoutDashboard, exact: true, also: [] },
  { href: "/admin/news", label: "Tin tức", icon: Newspaper, exact: false, also: [] },
  { href: "/admin/users", label: "Người dùng", icon: Users, exact: false, also: [] },
  { href: "/admin/courses", label: "Học vụ", icon: BookOpen, exact: false, also: ["/admin/grading"] },
  { href: "/admin/library", label: "Thư viện", icon: FolderKanban, exact: false, also: [] },
  { href: "/admin/schedule", label: "Lịch lớp", icon: CalendarDays, exact: false, also: [] },
];

export default function AdminSidebar({
  isOpen,
  onClose,
  collapsed = false,
  onToggleCollapsed,
}: AdminSidebarProps) {
  const pathname = usePathname();
  // Lưu mục vừa click để đổi active ngay lập tức, không chờ route tải xong
  const [pendingNav, setPendingNav] = useState<{
    href: string;
    fromPathname: string;
  } | null>(null);

  const effectivePath =
    pendingNav && pendingNav.fromPathname === pathname
      ? pendingNav.href
      : pathname;

  const isItemActive = useCallback(
    (item: (typeof ADMIN_NAV_ITEMS)[number], targetPath = effectivePath) =>
      item.exact
        ? targetPath === item.href
        : [item.href, ...item.also].some((href) => targetPath.startsWith(href)),
    [effectivePath],
  );

  const handleNavClick = useCallback(
    (
      e: ReactMouseEvent<HTMLAnchorElement>,
      item: (typeof ADMIN_NAV_ITEMS)[number],
    ) => {
      onClose();
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      setPendingNav(
        isItemActive(item, pathname)
          ? null
          : { href: item.href, fromPathname: pathname },
      );
    },
    [isItemActive, onClose, pathname],
  );

  const pendingDocs = MOCK_ADMIN_OVERVIEW_RESPONSE.data.pendingDocumentsCount;

  return (
    <aside
      className={`admin-sidebar ${isOpen ? "is-open" : ""}`}
      aria-label="Điều hướng quản trị"
    >
      <div className="admin-sidebar-top">
        <Link href="/admin" className="admin-brand" onClick={onClose}>
          <span className="admin-brand-name">
            KMA<i className="admin-brand-badge">Admin</i>
          </span>
        </Link>

        {onToggleCollapsed && (
          <button
            type="button"
            className="admin-sb-toggle"
            aria-expanded={!collapsed}
            aria-controls="admin-sidebar-nav"
            aria-label={collapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
            title={collapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
            onClick={onToggleCollapsed}
          >
            {collapsed ? (
              <ChevronsRight size={18} strokeWidth={2.5} aria-hidden="true" />
            ) : (
              <ChevronsLeft size={18} strokeWidth={2.5} aria-hidden="true" />
            )}
          </button>
        )}

        <button
          type="button"
          className="admin-sidebar-close"
          onClick={onClose}
          aria-label="Đóng menu quản trị"
        >
          <X size={18} />
        </button>
      </div>

      <nav id="admin-sidebar-nav" className="admin-nav" aria-label="Danh mục quản trị">
        <div className="admin-nav-list">
          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isItemActive(item);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                data-tooltip={item.label}
                className={`admin-nav-link ${active ? "is-active" : ""}`}
                onClick={(e) => handleNavClick(e, item)}
              >
                <span className="admin-nav-icon" aria-hidden="true">
                  <Icon size={15} strokeWidth={2.4} />
                </span>
                <span className="admin-nav-label">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="admin-mascot">
        <Image
          src="/foxy/frames/stand-read/01.webp"
          alt=""
          width={44}
          height={54}
          className="admin-mascot-foxy"
          aria-hidden="true"
        />
        <p className="admin-mascot-text">
          {pendingDocs > 0
            ? `${pendingDocs} tài liệu đang chờ duyệt. Làm xong rồi nghỉ tay nhé!`
            : "Không còn tài liệu chờ duyệt. Nghỉ tay chút nhé!"}
        </p>
      </div>

      <div className="admin-sidebar-footer">
        <Link href="/dashboard" className="admin-switch-btn" data-tooltip="Sang Dashboard SV" onClick={onClose}>
          <span className="admin-actions">
            <ArrowLeftRight size={15} aria-hidden="true" />
            <span className="admin-nav-label">Sang Dashboard SV</span>
          </span>
          <span className="admin-nav-label">Demo</span>
        </Link>

        <Link href="/" className="admin-home-btn" data-tooltip="Về trang Home" onClick={onClose}>
          <Home size={15} aria-hidden="true" />
          <span className="admin-nav-label">Về trang Home</span>
        </Link>
      </div>
    </aside>
  );
}
