"use client";

import { GraduationCap } from "lucide-react";
import type { Course } from "@/lib/mock/dashboard";
import StudyBanner from "./StudyBanner";

/**
 * Dải vàng tiến độ hoàn thành khung chương trình dùng chung StudyBanner:
 * số tín chỉ tích lũy + thanh tiến độ chia 3 đoạn (Đã học / Đang học / Chưa học).
 */

interface CurriculumProgressProps {
  courses: Course[];
}

export default function CurriculumProgress({
  courses,
}: CurriculumProgressProps) {
  const totalCredits = courses.reduce((sum, c) => sum + c.credits, 0);
  const doneCredits = courses
    .filter((c) => c.status === "da-hoc")
    .reduce((sum, c) => sum + c.credits, 0);
  const activeCredits = courses
    .filter((c) => c.status === "dang-hoc")
    .reduce((sum, c) => sum + c.credits, 0);
  const todoCredits = courses
    .filter((c) => c.status === "chua-hoc")
    .reduce((sum, c) => sum + c.credits, 0);

  const percent =
    totalCredits > 0 ? Math.round((doneCredits / totalCredits) * 100) : 0;
  const donePct = totalCredits > 0 ? (doneCredits / totalCredits) * 100 : 0;
  const activePct = totalCredits > 0 ? (activeCredits / totalCredits) * 100 : 0;

  return (
    <StudyBanner
      className="curr-progress-banner"
      eyebrowId="curr-progress-label"
      eyebrow={
        <>
          <GraduationCap size={14} strokeWidth={2.6} aria-hidden="true" />
          TIẾN ĐỘ KHUNG CHƯƠNG TRÌNH
        </>
      }
      value={
        <span className="study-banner-headline">
          <span>
            {doneCredits} / {totalCredits} TÍN CHỈ
          </span>
          <small>· {percent}%</small>
        </span>
      }
      progress={{
        ariaLabel: "Tiến độ hoàn thành khung chương trình",
        valueNow: percent,
        valueText: `Đã học ${doneCredits} tín chỉ, đang học ${activeCredits} tín chỉ, chưa học ${todoCredits} tín chỉ trên tổng ${totalCredits} tín chỉ (${percent}%)`,
        segments: [
          { key: "done", percent: donePct, tone: "green" },
          { key: "active", percent: activePct, tone: "gold" },
        ],
        caption: (
          <>
            <span className="study-banner-legend">
              <span
                className="study-banner-swatch study-banner-swatch--green"
                aria-hidden="true"
              />
              Đã học {doneCredits}
            </span>
            <span className="study-banner-legend">
              <span
                className="study-banner-swatch study-banner-swatch--gold"
                aria-hidden="true"
              />
              Đang học {activeCredits}
            </span>
            <span className="study-banner-legend">
              <span
                className="study-banner-swatch study-banner-swatch--empty"
                aria-hidden="true"
              />
              Chưa học {todoCredits}
            </span>
          </>
        ),
      }}
    />
  );
}
