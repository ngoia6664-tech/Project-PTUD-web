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
  SlidersHorizontal,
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
}

const ADMIN_NAV_ITEMS = [
  { href: "/admin", label: "Tổng quan", icon: LayoutDashboard, exact: true },
  { href: "/admin/news", label: "Tin tức & nguồn", icon: Newspaper, exact: false },
  { href: "/admin/schedule", label: "Lịch học chung", icon: CalendarDays, exact: false },
  { href: "/admin/users", label: "Người dùng", icon: Users, exact: false },
  { href: "/admin/courses", label: "Môn học & CTĐT", icon: BookOpen, exact: false },
  { href: "/admin/library", label: "Thư viện tài liệu", icon: FolderKanban, exact: false },
  { href: "/admin/grading", label: "Cấu hình thang điểm", icon: SlidersHorizontal, exact: false },
];

export default function AdminSidebar({ isOpen, onClose }: AdminSidebarProps) {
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
      item.exact ? targetPath === item.href : targetPath.startsWith(item.href),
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

        <button
          type="button"
          className="admin-sidebar-close"
          onClick={onClose}
          aria-label="Đóng menu quản trị"
        >
          <X size={18} />
        </button>
      </div>

      <nav className="admin-nav" aria-label="Danh mục quản trị">
        <div className="admin-nav-list">
          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isItemActive(item);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`admin-nav-link ${active ? "is-active" : ""}`}
                onClick={(e) => handleNavClick(e, item)}
              >
                <span className="admin-nav-icon" aria-hidden="true">
                  <Icon size={15} strokeWidth={2.4} />
                </span>
                <span>{item.label}</span>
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
          {pendingDocs} tài liệu đang chờ duyệt. Làm xong rồi nghỉ tay nhé!
        </p>
      </div>

      <div className="admin-sidebar-footer">
        <Link href="/dashboard" className="admin-switch-btn" onClick={onClose}>
          <span className="admin-actions">
            <ArrowLeftRight size={15} />
            Sang Dashboard SV
          </span>
          <span>Demo</span>
        </Link>

        <Link href="/" className="admin-home-btn" onClick={onClose}>
          <Home size={15} />
          <span>Về trang Home</span>
        </Link>
      </div>
    </aside>
  );
}
