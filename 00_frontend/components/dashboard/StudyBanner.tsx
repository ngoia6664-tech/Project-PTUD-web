"use client";

import type { ReactNode } from "react";
import "./study-hero.css";

export interface StudyBannerSegment {
  key: string;
  /** Phần trăm chiều rộng (0–100) của đoạn trên thanh tiến độ. */
  percent: number;
  tone: "crimson" | "green" | "gold";
}

export interface StudyBannerProps {
  /** Nhãn nhỏ góc trái trên (vd: "GPA TÍCH LŨY", "KHUNG CHƯƠNG TRÌNH"). */
  eyebrow: ReactNode;
  eyebrowId?: string;
  /** Chip phụ bên cạnh nhãn (vd: "110/150 tín chỉ"). */
  badge?: ReactNode;
  /** Số liệu chính cỡ lớn (Arial Black). */
  value: ReactNode;
  /** Dòng phụ cạnh hoặc dưới số chính (vd: "mục tiêu 3.60 · còn 0.29"). */
  subline?: ReactNode;
  /** Thanh tiến độ vuông dày (hỗ trợ 1 đoạn hoặc nhiều đoạn màu). */
  progress?: {
    ariaLabel: string;
    valueNow: number;
    valueText?: string;
    segments: StudyBannerSegment[];
    caption?: ReactNode;
  };
  /** Dòng trạng thái / chú giải đặt dưới thanh hoặc dưới số liệu. */
  footer?: ReactNode;
  busy?: boolean;
  className?: string;
}

/**
 * Dải vàng Neo-brutalism thấp (~96–120px) dùng chung cho trang Học tập
 * (/dashboard/study) và trang Chương trình (/dashboard/curriculum).
 */
export default function StudyBanner({
  eyebrow,
  eyebrowId,
  badge,
  value,
  subline,
  progress,
  footer,
  busy = false,
  className = "",
}: StudyBannerProps) {
  return (
    <section
      className={`study-banner ${className}`.trim()}
      aria-labelledby={eyebrowId}
      aria-busy={busy}
    >
      <div className="study-banner-main">
        <div className="study-banner-top">
          <span id={eyebrowId} className="study-banner-pill">
            {eyebrow}
          </span>
          {badge}
        </div>
        <div className="study-banner-reading">
          <div className="study-banner-value">{value}</div>
          {subline && <div className="study-banner-subline">{subline}</div>}
        </div>
      </div>

      {(progress || footer) && (
        <div className="study-banner-side">
          {progress && (
            <div className="study-banner-meter">
              <div
                className="study-banner-bar"
                role="progressbar"
                aria-label={progress.ariaLabel}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.max(0, Math.min(100, progress.valueNow))}
                aria-valuetext={progress.valueText}
              >
                {progress.segments.map((seg) => {
                  const width = Math.max(0, Math.min(100, seg.percent));
                  if (width <= 0) return null;
                  return (
                    <span
                      key={seg.key}
                      className={`study-banner-seg study-banner-seg--${seg.tone}`}
                      style={{ width: `${width}%` }}
                    />
                  );
                })}
              </div>
              {progress.caption && (
                <div className="study-banner-caption">{progress.caption}</div>
              )}
            </div>
          )}
          {footer && <div className="study-banner-footer">{footer}</div>}
        </div>
      )}
    </section>
  );
}
