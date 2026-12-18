"use client";

import { GraduationCap } from "lucide-react";
import type { CurriculumSummary } from "@/lib/curriculumApi";
import StudyBanner from "./StudyBanner";

export default function CurriculumProgress({ summary }: { summary: CurriculumSummary }) {
  const { requiredCredits, completedCredits, completedCourses, totalCourses } = summary;
  // Tổng tín chỉ yêu cầu do backend tính, không cộng tất cả môn tự chọn trong danh sách.
  const percent = requiredCredits > 0
    ? Math.min(100, Math.max(0, completedCredits / requiredCredits * 100))
    : 0;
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
          <span>{completedCredits} / {requiredCredits} TÍN CHỈ</span>
          <small>· {Math.round(percent)}%</small>
        </span>
      }
      subline={`Đã hoàn thành ${completedCourses} / ${totalCourses} môn · ${completedCredits} / ${requiredCredits} tín chỉ`}
      progress={{
        ariaLabel: "Tiến độ hoàn thành khung chương trình",
        valueNow: percent,
        valueText: `Đã hoàn thành ${completedCredits} trên ${requiredCredits} tín chỉ, ${completedCourses} trên ${totalCourses} môn`,
        segments: [{ key: "done", percent, tone: "green" }],
        caption: <>Hoàn thành {completedCredits} TC · Còn {Math.max(0, requiredCredits - completedCredits)} TC</>,
      }}
    />
  );
}
