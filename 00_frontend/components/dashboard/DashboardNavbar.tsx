"use client";

import {
  type MouseEvent as ReactMouseEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  CalendarDays,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  FolderKanban,
  GraduationCap,
  Home,
  LayoutDashboard,
  LogOut,
  Newspaper,
  Search,
  ShieldCheck,
  Swords,
  UserCircle2,
} from "lucide-react";
import { clearAuthToken } from "@/lib/api";
import ThemeToggle from "./ThemeToggle";

/**
 * Điều hướng khu vực sinh viên theo phong cách Neo-brutalism:
 * - Desktop (>=1024px): Sidebar trái đen ấm gồm đúng 6 mục TOP_NAV_ITEMS + thẻ MẸO kèm Foxy đọc sách.
 * - Trên cùng cột nội dung: ô tìm kiếm (hình thức), chuông tin tức, nút sáng/tối ThemeToggle,
 *   và thẻ sinh viên kèm menu Hồ sơ / Admin / Home / Đăng xuất.
 * - Điện thoại & tablet (<1024px): thanh nav đen cố định ở đáy màn hình có 6 mục + safe-area.
 */

export interface NavbarUser {
  fullName: string;
  studentCode: string;
  className: string;
  avatarInitials: string;
}

interface DashboardNavbarProps {
  user: NavbarUser | null;
  unreadNewsCount: number;
  onLogout?: () => void;
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
}

interface NavTabItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
  extraPrefixes?: string[];
}

const TOP_NAV_ITEMS: NavTabItem[] = [
  {
    href: "/dashboard",
    label: "Tổng quan",
    shortLabel: "Tổng quan",
    icon: LayoutDashboard,
    exact: true,
  },
  { href: "/dashboard/news", label: "Tin tức", shortLabel: "Tin tức", icon: Newspaper },
  { href: "/dashboard/schedule", label: "Lịch học", shortLabel: "Lịch học", icon: CalendarDays },
  {
    href: "/dashboard/study",
    label: "Học tập",
    shortLabel: "Học tập",
    icon: GraduationCap,
    extraPrefixes: ["/dashboard/gpa", "/dashboard/curriculum"],
  },
  { href: "/dashboard/library", label: "Thư viện", shortLabel: "Thư viện", icon: FolderKanban },
  { href: "/battleground", label: "Battle Royale", shortLabel: "Đấu trường", icon: Swords },
];

export default function DashboardNavbar({
  user,
  unreadNewsCount,
  onLogout,
  sidebarCollapsed = false,
  onToggleSidebar,
}: DashboardNavbarProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // Lưu tab vừa click để đổi active ngay lập tức, không chờ route tải xong
  const [pendingNav, setPendingNav] = useState<{
    href: string;
    fromPathname: string;
  } | null>(null);

  const menuWrapRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  function handleLogoutClick() {
    setMenuOpen(false);
    if (onLogout) {
      onLogout();
      return;
    }
    clearAuthToken();
    if (typeof window !== "undefined") {
      window.location.replace("/login");
    }
  }

  const effectivePath =
    pendingNav && pendingNav.fromPathname === pathname
      ? pendingNav.href
      : pathname;

  const isItemActive = useCallback(
    (item: NavTabItem, targetPath = effectivePath) => {
      if (item.exact) return targetPath === item.href;
      if (targetPath.startsWith(item.href)) return true;
      if (item.extraPrefixes?.some((prefix) => targetPath.startsWith(prefix))) {
        return true;
      }
      return false;
    },
    [effectivePath],
  );

  const handleNavClick = useCallback(
    (e: ReactMouseEvent<HTMLAnchorElement>, item: NavTabItem) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      setPendingNav(
        isItemActive(item, pathname)
          ? null
          : { href: item.href, fromPathname: pathname },
      );
    },
    [isItemActive, pathname],
  );

  useEffect(() => {
    if (!menuOpen && !searchOpen) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setSearchOpen(false);
      }
    }

    function handlePointerDown(e: MouseEvent) {
      if (
        menuOpen &&
        menuWrapRef.current &&
        !menuWrapRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [menuOpen, searchOpen]);

  const userSubtitle = user
    ? [user.studentCode, user.className ? `Lớp ${user.className}` : ""]
        .filter(Boolean)
        .join(" • ") || "Sinh viên KMA"
    : "Sinh viên KMA";

  return (
    <>
      {/* Sidebar trái đen ấm (>=1024px, hỗ trợ thu gọn icon-only) */}
      <aside className="dash-sidebar" aria-label="Điều hướng chính">
        <div className="dash-sb-head">
          <Link
            href="/dashboard"
            className="dash-sb-brand"
            aria-label="KMA Overall — Trang tổng quan"
          >
            <span className="dash-sb-brand-short">KMA</span>
            <i className="dash-sb-badge">Overall</i>
          </Link>

          {onToggleSidebar && (
            <button
              type="button"
              className="dash-sb-toggle"
              aria-expanded={!sidebarCollapsed}
              aria-controls="dash-sidebar-nav"
              aria-label={
                sidebarCollapsed
                  ? "Mở rộng thanh điều hướng"
                  : "Thu gọn thanh điều hướng"
              }
              title={
                sidebarCollapsed
                  ? "Mở rộng thanh điều hướng"
                  : "Thu gọn thanh điều hướng"
              }
              onClick={onToggleSidebar}
            >
              {sidebarCollapsed ? (
                <ChevronsRight size={18} strokeWidth={2.5} aria-hidden="true" />
              ) : (
                <ChevronsLeft size={18} strokeWidth={2.5} aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        <nav
          id="dash-sidebar-nav"
          className="dash-sb-nav"
          aria-label="Danh mục sinh viên"
        >
          {TOP_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isItemActive(item);
            const showDot =
              item.href === "/dashboard/news" && unreadNewsCount > 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={(e) => handleNavClick(e, item)}
                aria-current={active ? "page" : undefined}
                aria-label={item.label}
                data-tooltip={item.label}
                className={`dash-sb-link ${active ? "is-active" : ""}`}
              >
                <span className="dash-sb-icon" aria-hidden="true">
                  <Icon size={15} strokeWidth={2.4} />
                  {showDot && <span className="dash-sb-dot" />}
                </span>
                <span className="dash-sb-label">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Thanh công cụ phía trên cột nội dung */}
      <header className="dash-topbar">
        <div className="dash-topbar-inner">
          <Link href="/dashboard" className="dash-topbar-brand">
            KMA<i className="dash-sb-badge">Overall</i>
          </Link>

          <div
            className={`dash-topbar-search ${searchOpen ? "is-open" : ""}`}
            role="search"
          >
            <Search size={16} strokeWidth={2.5} aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="search"
              className="dash-search-input"
              placeholder="Tìm môn học, tin tức, tài liệu…"
              aria-label="Tìm môn học, tin tức, tài liệu"
            />
          </div>

          <div className="dash-topbar-spacer" />

          <div className="dash-topbar-end">
            <button
              type="button"
              className="dash-icon-circle dash-search-toggle"
              aria-label="Mở ô tìm kiếm"
              aria-expanded={searchOpen}
              onClick={() => {
                setSearchOpen((v) => !v);
                window.setTimeout(() => searchInputRef.current?.focus(), 20);
              }}
            >
              <Search size={17} strokeWidth={2.5} aria-hidden="true" />
            </button>

            <Link
              href="/dashboard/news"
              className="dash-icon-circle"
              aria-label={`Tin tức (${unreadNewsCount} tin chưa đọc)`}
              title={`Tin tức (${unreadNewsCount} tin chưa đọc)`}
            >
              <Bell size={17} strokeWidth={2.4} aria-hidden="true" />
              {unreadNewsCount > 0 && (
                <span className="dash-bell-count" aria-hidden="true">
                  {unreadNewsCount}
                </span>
              )}
            </Link>

            <ThemeToggle />

            <div className="dash-user-menu-wrap" ref={menuWrapRef}>
              <button
                type="button"
                className="dash-avatar-btn"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="Mở menu tài khoản"
              >
                <span className="dash-avatar-circle">
                  {user?.avatarInitials ?? "—"}
                </span>
                <span className="dash-user-meta">
                  <strong className="dash-user-name">
                    {user?.fullName || "Sinh viên"}
                  </strong>
                  <span className="dash-user-sub">{userSubtitle}</span>
                </span>
                <ChevronDown
                  size={15}
                  strokeWidth={2.5}
                  className={`dash-chevron ${menuOpen ? "dash-chevron--open" : ""}`}
                />
              </button>

              <div
                className={`dash-dropdown ${menuOpen ? "dash-dropdown--open" : ""}`}
                role="menu"
                aria-hidden={!menuOpen}
                inert={!menuOpen}
              >
                <div className="dash-dropdown-head">
                  <strong style={{ display: "block", fontSize: "0.88rem" }}>
                    {user?.fullName || "—"}
                  </strong>
                  <span style={{ fontSize: "0.76rem" }}>{userSubtitle}</span>
                </div>

                <Link
                  href="/dashboard/profile"
                  className="dash-dropdown-item"
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                >
                  <UserCircle2 size={16} />
                  Hồ sơ
                </Link>
                <Link
                  href="/admin"
                  prefetch={false}
                  className="dash-dropdown-item"
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                >
                  <ShieldCheck size={16} />
                  Chuyển sang Admin (Demo)
                </Link>
                <Link
                  href="/"
                  className="dash-dropdown-item"
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                >
                  <Home size={16} />
                  Về Home
                </Link>
                <button
                  type="button"
                  className="dash-dropdown-item"
                  role="menuitem"
                  style={{
                    width: "100%",
                    border: 0,
                    background: "transparent",
                    cursor: "pointer",
                    textAlign: "left",
                    fontFamily: "inherit",
                  }}
                  onClick={handleLogoutClick}
                >
                  <LogOut size={16} />
                  Đăng xuất
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Thanh nav đen cố định ở đáy màn hình dưới 1024px */}
      <nav className="dash-bottom-nav" aria-label="Điều hướng di động">
        {TOP_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isItemActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={(e) => handleNavClick(e, item)}
              aria-current={active ? "page" : undefined}
              className={`dash-bottom-link ${active ? "is-active" : ""}`}
            >
              <Icon size={18} strokeWidth={2.4} aria-hidden="true" />
              <span>{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
