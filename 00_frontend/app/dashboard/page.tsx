"use client";

import { useEffect, useMemo, useState } from "react";
import { useDashboardTicker } from "@/components/dashboard/DashboardShell";
import OverviewHero from "@/components/dashboard/OverviewHero";
import StudentJourney from "@/components/dashboard/StudentJourney";
import BattleRoyaleCard from "@/components/dashboard/BattleRoyaleCard";
import "@/components/dashboard/overview-pixel.css";
import OverviewStats, {
  TOTAL_PROGRAM_CREDITS,
  type GradesSummaryData,
} from "@/components/dashboard/OverviewStats";
import { TodaySchedule } from "@/components/dashboard/NextClassCard";
import LatestNewsCard from "@/components/dashboard/LatestNewsCard";
import { apiFetch } from "@/lib/api";
import { foxyReact } from "@/lib/foxyReact";
import {
  MOCK_NEWS_RESPONSE,
  MOCK_OVERVIEW_RESPONSE,
  MOCK_SCHEDULE_RESPONSE,
  MOCK_STUDENT,
  type NewsPost,
} from "@/lib/mock/dashboard";
import { fetchNews } from "@/lib/newsApi";

/**
 * Trang Tổng quan sinh viên (/dashboard):
 * - Thông tin sinh viên lấy thật từ GET /auth/me.
 * - 4 thẻ KPI học tập lấy thật từ GET /grades/summary.
 * - Khối 3 tin mới nhất lấy thật từ GET /api/news?limit=3.
 * - Dải ticker phía trên dùng lại dữ liệu của trang Tổng quan (thay cho HeroNewsNote).
 * - Khối chưa có backend (Hôm nay & buổi học tiếp theo, Hành trình) giữ dữ liệu mẫu kèm nhãn "Dữ liệu mẫu".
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
    const last = Number(localStorage.getItem("kma-last-level"));
    if (last && MOCK_STUDENT.level > last) foxyReact("levelup", `Lên học kỳ ${MOCK_STUDENT.level}!`);
    localStorage.setItem("kma-last-level", String(MOCK_STUDENT.level));
  }, []);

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

  const tickerItems = useMemo(() => {
    const todayCount = mockOverview.nextClass
      ? MOCK_SCHEDULE_RESPONSE.data.filter(
          (ev) => ev.dayOfWeek === mockOverview.nextClass?.dayOfWeek,
        ).length
      : 0;
    const gpaVal =
      !summaryLoading && !summaryError && summary !== null && Number.isFinite(Number(summary.GPA))
        ? Number(summary.GPA).toFixed(2)
        : null;
    const creditsVal =
      !summaryLoading && !summaryError && summary !== null && Number.isFinite(Number(summary.totalCredits))
        ? Number(summary.totalCredits)
        : null;
    const remainCredits =
      creditsVal !== null ? Math.max(0, TOTAL_PROGRAM_CREDITS - creditsVal) : null;
    const headline =
      latestNews[0]?.title ?? MOCK_NEWS_RESPONSE.data[0]?.title ?? "Cổng thông tin KMA";

    return [
      `● Hôm nay: ${todayCount} ca học`,
      gpaVal ? `✱ GPA tích lũy ${gpaVal} / 4.00` : `✱ ${mockOverview.currentSemester}`,
      `● Tin mới: ${headline}`,
      remainCredits !== null
        ? `✱ Còn ${remainCredits} tín chỉ tốt nghiệp`
        : `✱ Tiến độ ${TOTAL_PROGRAM_CREDITS} tín chỉ`,
    ];
  }, [
    latestNews,
    mockOverview.currentSemester,
    mockOverview.nextClass,
    summary,
    summaryError,
    summaryLoading,
  ]);

  useDashboardTicker(tickerItems);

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
    <main className="ov-stack">
      <OverviewHero
        name={userLoading ? "..." : user?.full_name || "—"}
        subtitle={heroSubtitle}
        nextClass={mockOverview.nextClass}
      />
      <OverviewStats
        summary={summary}
        loading={summaryLoading}
        error={summaryError}
        admissionYear={user?.admission_year}
      />
      <div className="ov-lower">
        <TodaySchedule nextClass={mockOverview.nextClass} />
        <LatestNewsCard
          posts={latestNews}
          loading={newsLoading}
          error={newsError}
          onRetry={handleRetryNews}
        />
      </div>
      <StudentJourney />
      <BattleRoyaleCard />
    </main>
  );
}
