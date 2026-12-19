"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, BookOpenCheck, GraduationCap, TrendingUp } from "lucide-react";
import AnimatedNumber from "@/components/ui/AnimatedNumber";
import { semesterFromAdmissionYear } from "@/lib/mock/dashboard";
import { programCredits, type CurriculumSummary } from "@/lib/curriculumApi";
import "./overview-pixel.css";


export interface GradesSummaryData {
  GPA: number;
  totalCredits: number;
  coursesCount: number;
}

interface OverviewStatsProps {
  summary: GradesSummaryData | null;
  loading: boolean;
  error: boolean;
  /** Năm nhập học (từ /auth/me) để suy ra học kỳ hiện tại. */
  admissionYear?: number | null;
  /** Tóm tắt chương trình đào tạo (GET /curriculum), có thì tín chỉ khớp trang Chương trình. */
  program?: CurriculumSummary | null;
}

export default function OverviewStats({
  summary,
  loading,
  error,
  admissionYear,
  program,
}: OverviewStatsProps) {
  const hasData = !loading && !error && summary !== null;
  const gpa = hasData ? Number(summary.GPA) : NaN;
  const prog = programCredits(program, hasData ? Number(summary.totalCredits) : null);
  const credits = prog.done ?? NaN;
  const pct = Number.isFinite(credits)
    ? Math.min(100, Math.max(0, Math.round((credits / prog.total) * 100)))
    : null;
  // Tính sau khi mount: new Date() khi prerender bị Next chặn và làm lệch HTML.
  const [sem, setSem] = useState<number | null>(null);
  useEffect(() => {
    const t = window.setTimeout(
      () => setSem(semesterFromAdmissionYear(admissionYear)),
      0,
    );
    return () => window.clearTimeout(t);
  }, [admissionYear]);
  const skel = <span className="ov-skel" aria-hidden="true" />;

  return (
    <section
      className="ov-stats-grid"
      aria-label="Chỉ số học tập tổng quan"
      aria-busy={loading}
    >
      <Link href="/dashboard/curriculum" className="ov-stat-card ov-stat-card--c1">
        <span className="ov-stat-tag">HỌC KỲ</span>
        <span className="ov-stat-head">
          <GraduationCap size={15} strokeWidth={2.5} aria-hidden="true" />
          Học kỳ
        </span>
        <div className="ov-stat-val">HK {sem ?? "—"}</div>
        <div className="ov-stat-foot">
          <span className="ov-stat-sub">
            EXP {pct !== null ? `${pct}%` : "—"} chương trình
          </span>
          <div
            className="ov-exp"
            role="progressbar"
            aria-label="Tiến độ chương trình"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct ?? 0}
          >
            <i style={{ width: `${pct ?? 0}%` }} />
          </div>
        </div>
      </Link>

      <Link href="/dashboard/gpa" className="ov-stat-card ov-stat-card--c2">
        <span className="ov-stat-tag ov-stat-tag--alt">THANG 4.0</span>
        <span className="ov-stat-head">
          <Award size={15} strokeWidth={2.5} aria-hidden="true" />
          GPA tích lũy
        </span>
        <div className="ov-stat-val">
          {loading ? (
            skel
          ) : Number.isFinite(gpa) ? (
            <AnimatedNumber value={gpa} decimals={2} />
          ) : (
            "—"
          )}
        </div>
        <div className="ov-stat-foot">
          <span className="ov-stat-sub">Điểm trung bình (/ 4.00)</span>
          {!loading && !error && summary === null && (
            <div className="ov-note">
              Chưa có bảng điểm, vào Học tập để dán bảng điểm
            </div>
          )}
          {!loading && error && (
            <div className="ov-note">Không tải được điểm</div>
          )}
        </div>
      </Link>

      <Link href="/dashboard/gpa" className="ov-stat-card ov-stat-card--c3">
        <span className="ov-stat-tag">TÍN CHỈ</span>
        <span className="ov-stat-head">
          <BookOpenCheck size={15} strokeWidth={2.5} aria-hidden="true" />
          Tín chỉ
        </span>
        <div className="ov-stat-val">
          {loading ? (
            skel
          ) : Number.isFinite(credits) ? (
            <>
              <AnimatedNumber value={credits} />
              <small>/{prog.total}</small>
            </>
          ) : (
            "—"
          )}
        </div>
        <div className="ov-stat-foot">
          <span className="ov-stat-sub">
            Trên tổng {prog.total} tín chỉ toàn khóa
          </span>
        </div>
      </Link>

      <Link href="/dashboard/curriculum" className="ov-stat-card ov-stat-card--c4">
        <span className="ov-stat-tag ov-stat-tag--alt">LỘ TRÌNH</span>
        <span className="ov-stat-head">
          <TrendingUp size={15} strokeWidth={2.5} aria-hidden="true" />
          Tiến độ
        </span>
        <div className="ov-stat-val">{pct !== null ? `${pct}%` : "—"}</div>
        <div className="ov-stat-foot">
          <span className="ov-stat-sub">Hoàn thành khung chương trình</span>
          <div className="ov-exp" aria-hidden="true">
            <i style={{ width: `${pct ?? 0}%` }} />
          </div>
        </div>
      </Link>
    </section>
  );
}
