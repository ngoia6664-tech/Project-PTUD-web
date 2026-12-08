"use client";

import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import "./dashboard.css";
import "./pixel-tokens.css";
import "./pixel-details.css";
import FoxyMascot from "./FoxyMascot";
import DashboardNavbar, { type NavbarUser } from "./DashboardNavbar";
import { applyTheme, resolveTheme } from "./ThemeToggle";
import { apiFetch, clearAuthToken } from "@/lib/api";
import {
  MOCK_NEWS_RESPONSE,
  MOCK_OVERVIEW_RESPONSE,
  MOCK_SCHEDULE_RESPONSE,
} from "@/lib/mock/dashboard";

/**
 * Khung giao diện bọc toàn bộ các trang trong /dashboard.
 * - Gọi GET /auth/me khi vào khu vực sinh viên để xác thực phiên (gặp 401 tự xóa token và về /login)
 *   và lấy thông tin sinh viên thật hiển thị trên Navbar.
 * - Quản lý dải ticker thông số phía trên nội dung (trang Tổng quan cập nhật bằng dữ liệu thật).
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

const TickerContext = createContext<((items: string[] | null) => void) | null>(
  null,
);

/** Cho phép trang Tổng quan truyền số liệu thật (GPA, tin mới nhất...) lên dải ticker chung. */
export function useDashboardTicker(items: string[] | null) {
  const setTicker = useContext(TickerContext);
  const key = items ? items.join("\0") : "";
  useEffect(() => {
    if (!setTicker) return;
    setTicker(items);
    return () => setTicker(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setTicker, key]);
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

const SIDEBAR_STORAGE_KEY = "kma-sidebar-student";
const COMPACT_DESKTOP_QUERY = "(min-width: 1024px) and (max-width: 1279px)";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export default function DashboardShell({
  children,
  fontClassName = "",
}: DashboardShellProps) {
  const [navbarUser, setNavbarUser] = useState<NavbarUser | null>(null);
  const [customTicker, setCustomTicker] = useState<string[] | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Áp theme lên <html> và khôi phục trạng thái thu gọn sidebar trước khi paint
  useIsomorphicLayoutEffect(() => {
    applyTheme(resolveTheme());

    const mql = window.matchMedia(COMPACT_DESKTOP_QUERY);
    function syncFromPreference() {
      try {
        const stored = localStorage.getItem(SIDEBAR_STORAGE_KEY);
        if (stored === "1" || stored === "0") {
          setSidebarCollapsed(stored === "1");
          return;
        }
      } catch {
        /* localStorage không khả dụng */
      }
      setSidebarCollapsed(mql.matches);
    }

    syncFromPreference();
    mql.addEventListener("change", syncFromPreference);
    return () => {
      mql.removeEventListener("change", syncFromPreference);
      document.documentElement.removeAttribute("data-theme");
    };
  }, []);

  function handleToggleSidebar() {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
      } catch {
        /* bỏ qua nếu không lưu được */
      }
      return next;
    });
  }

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

  const fallbackTicker = useMemo(() => {
    const nextClass = MOCK_OVERVIEW_RESPONSE.data.nextClass;
    const todayCount = nextClass
      ? MOCK_SCHEDULE_RESPONSE.data.filter(
          (ev) => ev.dayOfWeek === nextClass.dayOfWeek,
        ).length
      : 0;
    const latestHeadline = MOCK_NEWS_RESPONSE.data[0]?.title ?? "Cổng thông tin KMA";
    return [
      `● Hôm nay: ${todayCount} ca học`,
      `✱ ${unreadNewsCount} tin chưa đọc`,
      `● Tin mới: ${latestHeadline}`,
      `✱ ${MOCK_OVERVIEW_RESPONSE.data.currentSemester}`,
    ];
  }, [unreadNewsCount]);

  const tickerItems =
    customTicker && customTicker.length > 0 ? customTicker : fallbackTicker;

  return (
    <TickerContext.Provider value={setCustomTicker}>
      <div
        className={`dash-root ${fontClassName}`.trim()}
        lang="vi"
        data-sidebar={sidebarCollapsed ? "collapsed" : "expanded"}
      >
        <div className="dash-shell">
          <div className="dash-stage">
            <div className="dash-ticker" aria-hidden="true">
              <div className="dash-ticker-track">
                {[...tickerItems, ...tickerItems].map((text, idx) => (
                  <span key={idx} className="dash-ticker-item">
                    {text}
                  </span>
                ))}
              </div>
            </div>

            <DashboardNavbar
              user={navbarUser}
              unreadNewsCount={unreadNewsCount}
              onLogout={handleLogout}
              sidebarCollapsed={sidebarCollapsed}
              onToggleSidebar={handleToggleSidebar}
            />
            {children}
          </div>
        </div>
        <FoxyMascot />
      </div>
    </TickerContext.Provider>
  );
}
