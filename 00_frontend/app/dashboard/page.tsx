"use client";

import { useEffect, useMemo, useState } from "react";
import { useDashboardTicker } from "@/components/dashboard/DashboardShell";
import OverviewHero from "@/components/dashboard/OverviewHero";
import StudentJourney from "@/components/dashboard/StudentJourney";
import BattleRoyaleCard from "@/components/dashboard/BattleRoyaleCard";
import "@/components/dashboard/overview-pixel.css";
import OverviewStats, { type GradesSummaryData } from "@/components/dashboard/OverviewStats";
import { TodaySchedule, useScheduleEvents } from "@/components/dashboard/NextClassCard";
import LatestNewsCard from "@/components/dashboard/LatestNewsCard";
import { apiFetch } from "@/lib/api";
import { foxyReact } from "@/lib/foxyReact";
import { MOCK_NEWS_RESPONSE, MOCK_STUDENT, type NewsPost } from "@/lib/mock/dashboard";
import { fetchNews } from "@/lib/newsApi";
import { fetchCurriculum, programCredits, type CurriculumSummary } from "@/lib/curriculumApi";
import { dateRange, eventsOnDate, formatDmy } from "@/lib/studyData";

/**
 * Trang Tổng quan sinh viên (/dashboard):
 * - Thông tin sinh viên lấy thật từ GET /auth/me.
 * - 4 thẻ KPI học tập lấy thật từ GET /grades/summary.
 * - Khối 3 tin mới nhất lấy thật từ GET /api/news?limit=3.
 * - Dải ticker phía trên dùng lại dữ liệu của trang Tổng quan (thay cho HeroNewsNote).
 * - Ca tiếp theo + Lịch học hôm nay lấy thật từ lịch nhập qldt và lịch cá nhân (GET /schedule, /schedules).
 * - Hành trình sinh viên lấy thật từ chương trình đào tạo (GET /curriculum).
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
  const [program, setProgram] = useState<CurriculumSummary | null>(null);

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
      const [meRes, summaryRes, curriculumRes] = await Promise.allSettled([
        apiFetch<AuthMeResponse>("/auth/me", { method: "GET" }),
        apiFetch<GradesSummaryResponse>("/grades/summary", { method: "GET" }),
        fetchCurriculum(),
      ]);

      if (cancelled) return;
      if (curriculumRes.status === "fulfilled") setProgram(curriculumRes.value.summary);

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

  const { events: scheduleEvents, now } = useScheduleEvents();

  const tickerItems = useMemo(() => {
    const todayCount = scheduleEvents && now ? eventsOnDate(scheduleEvents, now).length : null;
    // Khoảng ngày học kỳ suy từ lịch nhập qldt; chưa nhập thì bỏ.
    const range = dateRange((scheduleEvents ?? []).filter((ev) => ev.source === "class"));
    const gpaVal =
      !summaryLoading && !summaryError && summary !== null && Number.isFinite(Number(summary.GPA))
        ? Number(summary.GPA).toFixed(2)
        : null;
    const creditsVal =
      !summaryLoading && !summaryError && summary !== null && Number.isFinite(Number(summary.totalCredits))
        ? Number(summary.totalCredits)
        : null;
    const credits = programCredits(program, creditsVal);
    const remainCredits = credits.done !== null ? Math.max(0, credits.total - credits.done) : null;
    const headline =
      latestNews[0]?.title ?? MOCK_NEWS_RESPONSE.data[0]?.title ?? "Cổng thông tin KMA";

    return [
      todayCount === null ? "● Đang tải lịch học" : `● Hôm nay: ${todayCount} ca học`,
      gpaVal
        ? `✱ GPA tích lũy ${gpaVal} / 4.00`
        : range
          ? `✱ Học kỳ ${formatDmy(range.from).slice(0, 5)} – ${formatDmy(range.to).slice(0, 5)}`
          : "✱ Cổng sinh viên KMA",
      `● Tin mới: ${headline}`,
      remainCredits !== null
        ? `✱ Còn ${remainCredits} tín chỉ tốt nghiệp`
        : `✱ Tiến độ ${credits.total} tín chỉ`,
    ];
  }, [
    latestNews,
    now,
    program,
    scheduleEvents,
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
      />
      <OverviewStats
        summary={summary}
        loading={summaryLoading}
        error={summaryError}
        admissionYear={user?.admission_year}
        program={program}
      />
      <div className="ov-lower">
        <TodaySchedule />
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
