"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays } from "lucide-react";
import DashboardHero from "@/components/dashboard/DashboardHero";
import OverviewStats, {
  type GradesSummaryData,
} from "@/components/dashboard/OverviewStats";
import NextClassCard from "@/components/dashboard/NextClassCard";
import LatestNewsCard from "@/components/dashboard/LatestNewsCard";
import OverviewShortcuts from "@/components/dashboard/OverviewShortcuts";
import { apiFetch } from "@/lib/api";
import { MOCK_OVERVIEW_RESPONSE, type NewsPost } from "@/lib/mock/dashboard";
import { fetchNews } from "@/lib/newsApi";

/**
 * Trang Tổng quan sinh viên (/dashboard):
 * - Thông tin sinh viên lấy thật từ GET /auth/me.
 * - 4 thẻ KPI học tập lấy thật từ GET /grades/summary.
 * - Khối 3 tin mới nhất lấy thật từ GET /api/news?limit=3.
 * - Khối chưa có backend (Hôm nay & buổi học tiếp theo) giữ dữ liệu mẫu kèm nhãn "Dữ liệu mẫu".
 */

const MAJOR_LABELS: Record<string, string> = {
  CNTT: "Công nghệ thông tin",
  ATTT: "An toàn thông tin",
  DTVT: "Điện tử viễn thông",
};

interface AuthMeUser {
  id: number | string;
  student_code: string;
  full_name: string;
  email: string;
  major: string;
  class_name: string;
  admission_year: number;
  role: string;
}

interface AuthMeResponse {
  ok?: boolean;
  user?: AuthMeUser;
}

interface GradesSummaryResponse {
  ok?: boolean;
  message?: string;
  summary: GradesSummaryData | null;
}

export default function DashboardOverviewPage() {
  const [user, setUser] = useState<AuthMeUser | null>(null);
  const [userLoading, setUserLoading] = useState(true);

  const [summary, setSummary] = useState<GradesSummaryData | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState(false);

  const [latestNews, setLatestNews] = useState<NewsPost[]>([]);
  const [newsLoading, setNewsLoading] = useState(true);
  const [newsError, setNewsError] = useState<string | null>(null);
  const [newsReloadTick, setNewsReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadDashboardData() {
      const [meRes, summaryRes] = await Promise.allSettled([
        apiFetch<AuthMeResponse>("/auth/me", { method: "GET" }),
        apiFetch<GradesSummaryResponse>("/grades/summary", { method: "GET" }),
      ]);

      if (cancelled) return;

      if (meRes.status === "fulfilled" && meRes.value?.user) {
        setUser(meRes.value.user);
      } else {
        setUser(null);
      }
      setUserLoading(false);

      if (summaryRes.status === "fulfilled") {
        setSummary(summaryRes.value?.summary ?? null);
        setSummaryError(false);
      } else {
        setSummary(null);
        setSummaryError(true);
      }
      setSummaryLoading(false);
    }

    loadDashboardData();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadLatestNews() {
      try {
        const items = await fetchNews({ limit: 3 });
        if (cancelled) return;
        setLatestNews(items);
        setNewsError(null);
      } catch (err: unknown) {
        if (cancelled) return;
        const message =
          err instanceof Error && err.message
            ? err.message
            : "Không thể tải danh sách tin tức mới nhất.";
        setLatestNews([]);
        setNewsError(message);
      } finally {
        if (!cancelled) {
          setNewsLoading(false);
        }
      }
    }

    loadLatestNews();
    return () => {
      cancelled = true;
    };
  }, [newsReloadTick]);

  function handleRetryNews() {
    setNewsLoading(true);
    setNewsError(null);
    setNewsReloadTick((n) => n + 1);
  }

  const mockOverview = MOCK_OVERVIEW_RESPONSE.data;

  const majorName = user?.major
    ? (MAJOR_LABELS[user.major.trim().toUpperCase()] ?? user.major.trim())
    : "";

  const subtitleParts = user
    ? [
        user.student_code?.trim(),
        user.class_name?.trim() ? `Lớp ${user.class_name.trim()}` : "",
        majorName ? `Ngành ${majorName}` : "",
      ].filter(Boolean)
    : [];

  const heroSubtitle = userLoading
    ? "Đang tải thông tin sinh viên..."
    : subtitleParts.length > 0
      ? subtitleParts.join(" • ")
      : "—";

  return (
    <>
      <DashboardHero
        eyebrow="Học viện Kỹ thuật Mật mã"
        titlePrefix="Chào,"
        titleHighlight={userLoading ? "..." : user?.full_name || "—"}
        subtitle={heroSubtitle}
      >
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/dashboard/study" className="dash-btn dash-btn--primary">
            Vào góc học tập
            <ArrowRight size={16} />
          </Link>
          <Link
            href="/dashboard/schedule"
            className="dash-btn dash-btn--outline-crimson"
          >
            <CalendarDays size={16} />
            Xem lịch học tuần
          </Link>
        </div>
      </DashboardHero>

      <main className="dash-main">
        <div className="dash-stack">
          {/* 4 thẻ KPI lấy dữ liệu thật từ GET /grades/summary */}
          <OverviewStats
            summary={summary}
            loading={summaryLoading}
            error={summaryError}
          />

          {/* Hôm nay & buổi học tiếp theo (dữ liệu mẫu) + 3 tin mới nhất (API thật) */}
          <div className="dash-overview-grid kma-stagger">
            <NextClassCard nextClass={mockOverview.nextClass} />
            <LatestNewsCard
              posts={latestNews}
              loading={newsLoading}
              error={newsError}
              onRetry={handleRetryNews}
            />
          </div>

          {/* 3 thẻ lối tắt theo đặc tả A1 */}
          <OverviewShortcuts />
        </div>
      </main>
    </>
  );
}
