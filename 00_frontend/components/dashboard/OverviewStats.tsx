"use client";

import { BookOpen, GraduationCap, Layers } from "lucide-react";
import AnimatedNumber from "@/components/ui/AnimatedNumber";
import KmaTiltCard from "@/components/ui/KmaTiltCard";
import { useInViewOnce } from "@/components/ui/useInViewOnce";

/**
 * Tổng tín chỉ tạm tính của chương trình đào tạo để tính tiến độ %.
 */
export const TOTAL_PROGRAM_CREDITS = 150;

export interface GradesSummaryData {
  GPA: number;
  totalCredits: number;
  coursesCount: number;
}

interface OverviewStatsProps {
  summary: GradesSummaryData | null;
  loading: boolean;
  error: boolean;
}

function SkeletonLine({ width, height = 24 }: { width: number | string; height?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-block",
        width,
        height,
        borderRadius: 6,
        background: "#efe5d5",
        verticalAlign: "middle",
      }}
    />
  );
}

export default function OverviewStats({
  summary,
  loading,
  error,
}: OverviewStatsProps) {
  const { ref, inView } = useInViewOnce<HTMLElement>(0.15);

  const hasData = !loading && !error && summary !== null;
  const gpaValue = hasData ? Number(summary.GPA) : null;
  const totalCredits = hasData ? Number(summary.totalCredits) : null;
  const coursesCount = hasData ? Number(summary.coursesCount) : null;

  const progressPercent =
    totalCredits !== null && Number.isFinite(totalCredits)
      ? Math.min(100, Math.max(0, Math.round((totalCredits / TOTAL_PROGRAM_CREDITS) * 100)))
      : null;

  return (
    <section
      ref={ref}
      className="dash-stats-grid kma-stagger"
      aria-label="Chỉ số học tập tổng quan"
      aria-busy={loading}
    >
      {/* KPI 1: GPA hiện tại */}
      <KmaTiltCard
        href="/dashboard/gpa"
        className="dash-card dash-card--hover dash-stat-card"
        style={{ justifyContent: "space-between" }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <span className="dash-stat-icon" aria-hidden="true">
            <GraduationCap size={22} strokeWidth={1.75} />
          </span>
          <div>
            <div className="dash-stat-value">
              {loading ? (
                <SkeletonLine width={68} height={28} />
              ) : gpaValue !== null && Number.isFinite(gpaValue) ? (
                <AnimatedNumber value={gpaValue} decimals={2} />
              ) : (
                "—"
              )}
            </div>
            <div className="dash-stat-label">
              GPA hiện tại (/ 4.00)
            </div>
            {!loading && !error && summary === null && (
              <div
                style={{
                  marginTop: 4,
                  fontSize: "0.75rem",
                  color: "#8b1218",
                  textDecoration: "underline",
                  textUnderlineOffset: 2,
                  lineHeight: 1.35,
                }}
              >
                Chưa có bảng điểm, vào Học tập để dán bảng điểm
              </div>
            )}
          </div>
        </div>
      </KmaTiltCard>

      {/* KPI 2: Tín chỉ tính GPA */}
      <KmaTiltCard
        href="/dashboard/gpa"
        className="dash-card dash-card--hover dash-stat-card"
      >
        <span className="dash-stat-icon" aria-hidden="true">
          <Layers size={21} strokeWidth={1.75} />
        </span>
        <div>
          <div className="dash-stat-value">
            {loading ? (
              <SkeletonLine width={82} height={28} />
            ) : totalCredits !== null && Number.isFinite(totalCredits) ? (
              <>
                <AnimatedNumber value={totalCredits} />
                <span
                  style={{
                    fontSize: "0.95rem",
                    color: "#5c5249",
                    fontWeight: 600,
                  }}
                >
                  /{TOTAL_PROGRAM_CREDITS}
                </span>
              </>
            ) : (
              "—"
            )}
          </div>
          <div className="dash-stat-label">Tín chỉ tính GPA</div>
        </div>
      </KmaTiltCard>

      {/* KPI 3: Tiến độ chương trình */}
      <KmaTiltCard
        href="/dashboard/curriculum"
        className="dash-card dash-card--hover dash-stat-card"
      >
        <svg
          width="48"
          height="48"
          viewBox="0 0 48 48"
          aria-hidden="true"
          style={{ flex: "none" }}
        >
          <circle
            cx="24"
            cy="24"
            r="19"
            fill="none"
            stroke="#efe5d5"
            strokeWidth="5"
          />
          <circle
            cx="24"
            cy="24"
            r="19"
            fill="none"
            stroke="#8b1218"
            strokeWidth="5"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100"
            strokeDashoffset={
              inView && progressPercent !== null ? 100 - progressPercent : 100
            }
            transform="rotate(-90 24 24)"
            className="kma-svg-arc"
          />
        </svg>
        <div>
          <div className="dash-stat-value">
            {loading ? (
              <SkeletonLine width={56} height={28} />
            ) : progressPercent !== null ? (
              <AnimatedNumber value={progressPercent} suffix="%" />
            ) : (
              "—"
            )}
          </div>
          <div className="dash-stat-label">Tiến độ chương trình</div>
        </div>
      </KmaTiltCard>

      {/* KPI 4: Số môn đã có điểm */}
      <KmaTiltCard
        href="/dashboard/gpa"
        className="dash-card dash-card--hover dash-stat-card"
      >
        <span className="dash-stat-icon" aria-hidden="true">
          <BookOpen size={21} strokeWidth={1.75} />
        </span>
        <div>
          <div className="dash-stat-value">
            {loading ? (
              <SkeletonLine width={48} height={28} />
            ) : coursesCount !== null && Number.isFinite(coursesCount) ? (
              <AnimatedNumber value={coursesCount} />
            ) : (
              "—"
            )}
          </div>
          <div className="dash-stat-label">Số môn đã có điểm</div>
        </div>
      </KmaTiltCard>
    </section>
  );
}
