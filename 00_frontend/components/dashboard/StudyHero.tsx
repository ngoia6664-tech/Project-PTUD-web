"use client";

import { AlertTriangle, Award } from "lucide-react";
import StudyBanner from "./StudyBanner";
import { type GradesSummaryData } from "./OverviewStats";
import { programCredits, type CurriculumSummary } from "@/lib/curriculumApi";

interface StudyHeroProps {
  summary: GradesSummaryData | null;
  loading: boolean;
  error: boolean;
  targetGpa?: number | null;
  /** Tóm tắt chương trình đào tạo, có thì tín chỉ khớp trang Chương trình. */
  program?: CurriculumSummary | null;
}

/**
 * Dải vàng gọn hiển thị GPA tích lũy trên trang trung tâm Học tập (/dashboard/study).
 * Dùng chung StudyBanner với trang Chương trình; không hiển thị hay tải Foxy.
 */
export default function StudyHero({
  summary,
  loading,
  error,
  targetGpa = null,
  program,
}: StudyHeroProps) {
  const hasData = !loading && !error && summary !== null;
  const gpa =
    hasData && Number.isFinite(Number(summary.GPA))
      ? Number(summary.GPA)
      : null;
  const prog = programCredits(
    program,
    hasData && Number.isFinite(Number(summary.totalCredits)) ? Number(summary.totalCredits) : null,
  );
  const credits = prog.done;

  const hasTarget =
    typeof targetGpa === "number" &&
    Number.isFinite(targetGpa) &&
    targetGpa > 0;
  const denominator = hasTarget ? targetGpa : 4.0;
  const progressPct =
    gpa !== null
      ? Math.min(100, Math.max(0, Math.round((gpa / denominator) * 100)))
      : 0;
  const gapToTarget =
    hasTarget && gpa !== null ? Math.max(0, targetGpa - gpa) : null;

  const statusNode = loading ? (
    <p className="study-banner-status" role="status">
      Đang tải dữ liệu điểm...
    </p>
  ) : error ? (
    <p
      className="study-banner-status study-banner-status--error"
      role="alert"
    >
      <AlertTriangle size={14} strokeWidth={2.5} aria-hidden="true" />
      Không tải được điểm từ máy chủ.
    </p>
  ) : summary === null ? (
    <p className="study-banner-status" role="status">
      Chưa có bảng điểm — mở tab <strong>Bảng điểm &amp; GPA</strong> để dán
      và lưu kết quả học tập.
    </p>
  ) : null;

  return (
    <StudyBanner
      className="study-hero"
      eyebrowId="study-hero-gpa-label"
      busy={loading}
      eyebrow={
        <>
          <Award size={14} strokeWidth={2.6} aria-hidden="true" />
          GPA TÍCH LŨY
        </>
      }
      badge={
        credits !== null ? (
          <span className="study-banner-badge">
            <strong>{credits}</strong>/{prog.total} tín chỉ
          </span>
        ) : null
      }
      value={
        <span className="study-banner-score">
          <strong>
            {loading ? (
              <span className="study-banner-skel" aria-hidden="true" />
            ) : gpa !== null ? (
              gpa.toFixed(2)
            ) : (
              "—"
            )}
          </strong>
          <small>/ 4.00</small>
        </span>
      }
      subline={
        hasTarget ? (
          <p className="study-banner-target">
            mục tiêu <strong>{targetGpa.toFixed(2)}</strong>
            {gapToTarget !== null && (
              <>
                {" · "}
                {gapToTarget === 0
                  ? "đã đạt mục tiêu"
                  : `còn ${gapToTarget.toFixed(2)}`}
              </>
            )}
          </p>
        ) : null
      }
      progress={{
        ariaLabel: hasTarget
          ? "Tiến độ GPA tới mục tiêu"
          : "Tiến độ GPA trên thang 4.00",
        valueNow: progressPct,
        valueText:
          gpa !== null
            ? `${gpa.toFixed(2)} trên ${denominator.toFixed(2)} (${progressPct}%)`
            : undefined,
        segments: [
          {
            key: "gpa",
            percent: progressPct,
            tone: "crimson",
          },
        ],
        caption: (
          <span className="study-banner-pct">
            {loading
              ? "Đang tải..."
              : gpa !== null
                ? `${progressPct}% ${hasTarget ? "tới mục tiêu" : "thang 4.00"}`
                : "0%"}
          </span>
        ),
      }}
      footer={statusNode}
    />
  );
}
