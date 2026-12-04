"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AnimatedNumber from "@/components/ui/AnimatedNumber";
import { TOTAL_PROGRAM_CREDITS, semesterFromAdmissionYear } from "@/lib/mock/dashboard";
import "./overview-pixel.css";

export { TOTAL_PROGRAM_CREDITS };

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
}

export default function OverviewStats({ summary, loading, error, admissionYear }: OverviewStatsProps) {
  const hasData = !loading && !error && summary !== null;
  const gpa = hasData ? Number(summary.GPA) : NaN;
  const credits = hasData ? Number(summary.totalCredits) : NaN;
  const pct = Number.isFinite(credits)
    ? Math.min(100, Math.max(0, Math.round((credits / TOTAL_PROGRAM_CREDITS) * 100)))
    : null;
  // Tính sau khi mount: new Date() khi prerender bị Next chặn và làm lệch HTML.
  const [sem, setSem] = useState<number | null>(null);
  useEffect(() => {
    const t = window.setTimeout(() => setSem(semesterFromAdmissionYear(admissionYear)), 0);
    return () => window.clearTimeout(t);
  }, [admissionYear]);
  const skel = <span className="ov-skel" aria-hidden="true" />;

  return (
    <section className="ov-box ov-strip" aria-label="Chỉ số học tập tổng quan" aria-busy={loading}>
      <Link href="/dashboard/curriculum" className="ov-stat">
        <span className="ov-lv" aria-hidden="true">Lv.{sem ?? "?"}</span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="ov-lbl">Học kỳ {sem ?? "—"} • EXP {pct !== null ? `${pct}%` : "—"}</div>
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

      <Link href="/dashboard/gpa" className="ov-stat">
        <div>
          <div className="ov-val">
            {loading ? skel : Number.isFinite(gpa) ? <AnimatedNumber value={gpa} decimals={2} /> : "—"}
          </div>
          <div className="ov-lbl">GPA (/ 4.00)</div>
          {!loading && !error && summary === null && (
            <div className="ov-note">Chưa có bảng điểm, vào Học tập để dán bảng điểm</div>
          )}
          {!loading && error && <div className="ov-note">Không tải được điểm</div>}
        </div>
      </Link>

      <Link href="/dashboard/gpa" className="ov-stat">
        <div>
          <div className="ov-val">
            {loading ? skel : Number.isFinite(credits) ? (
              <>
                <AnimatedNumber value={credits} />
                <small>/{TOTAL_PROGRAM_CREDITS}</small>
              </>
            ) : "—"}
          </div>
          <div className="ov-lbl">Tín chỉ tích lũy</div>
        </div>
      </Link>

      <Link href="/dashboard/curriculum" className="ov-stat">
        <span className="ov-donut">
          <svg width="44" height="44" viewBox="0 0 48 48" aria-hidden="true">
            <circle cx="24" cy="24" r="19" fill="none" stroke="var(--bg-sub, #F5E8D3)" strokeWidth="5" />
            <circle
              cx="24" cy="24" r="19" fill="none" stroke="var(--brand-red, #8B0D26)" strokeWidth="5"
              strokeLinecap="round" pathLength={100} strokeDasharray="100"
              strokeDashoffset={100 - (pct ?? 0)} transform="rotate(-90 24 24)"
            />
          </svg>
          <b>{pct !== null ? `${pct}%` : "—"}</b>
        </span>
        <div className="ov-lbl">Tiến độ tốt nghiệp</div>
      </Link>
    </section>
  );
}
