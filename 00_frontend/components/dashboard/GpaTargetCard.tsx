"use client";

import { Target } from "lucide-react";

/**
 * Thẻ kết quả GPA kỳ, GPA tích lũy và công cụ nhập "GPA mục tiêu"
 * để gợi ý điểm trung bình cần đạt ở các môn còn lại.
 */

export interface GpaTargetAdvice {
  totalCredits: number;
  requiredGpa: number;
  suggestionText: string;
  shortHint: string;
  isWarn: boolean;
  isAchieved: boolean;
}

export function computeGpaTargetAdvice(
  cumulativeGpa4: number,
  cumulativeCredits: number,
  remainingCredits: number,
  targetGpa: number,
): GpaTargetAdvice {
  const totalCredits = cumulativeCredits + remainingCredits;
  const requiredGpa =
    remainingCredits > 0
      ? (targetGpa * totalCredits - cumulativeGpa4 * cumulativeCredits) /
        remainingCredits
      : 0;

  let suggestionText = "";
  let shortHint = "";
  let isWarn = false;
  let isAchieved = false;

  if (remainingCredits <= 0) {
    isAchieved = true;
    suggestionText = "Bạn đã hoàn thành đủ tổng tín chỉ của chương trình.";
    shortHint = "Đã đủ tổng tín chỉ chương trình.";
  } else if (requiredGpa > 4.0) {
    isWarn = true;
    suggestionText = `Cần trung bình ${requiredGpa.toFixed(2)}/4.00 cho ${remainingCredits} tín chỉ còn lại — vượt mức tối đa 4.00. Bạn nên cân nhắc cải thiện các môn đã học hoặc điều chỉnh mục tiêu.`;
    shortHint = `Cần TB ${requiredGpa.toFixed(2)} ở ${remainingCredits} TC còn lại (vượt 4.00).`;
  } else if (requiredGpa <= 0) {
    isAchieved = true;
    suggestionText = `Bạn đã vượt mục tiêu ${targetGpa.toFixed(2)}! Chỉ cần duy trì kết quả ổn định ở ${remainingCredits} tín chỉ còn lại.`;
    shortHint = `Đã vượt mục tiêu ${targetGpa.toFixed(2)} (${remainingCredits} TC còn lại).`;
  } else {
    const letterHint =
      requiredGpa >= 3.8
        ? "từ A trở lên (≥ 8.5)"
        : requiredGpa >= 3.5
          ? "chủ yếu A và B+ (≥ 7.8)"
          : requiredGpa >= 3.0
            ? "từ B trở lên (≥ 7.0)"
            : "từ C+ trở lên (≥ 6.3)";
    suggestionText = `Để đạt GPA tích lũy ${targetGpa.toFixed(2)} khi tốt nghiệp, bạn cần đạt trung bình ${requiredGpa.toFixed(2)}/4.00 ở ${remainingCredits} tín chỉ còn lại (gợi ý: ${letterHint}).`;
    shortHint = `Cần TB ${requiredGpa.toFixed(2)} ở ${remainingCredits} TC còn lại (${letterHint}).`;
  }

  return {
    totalCredits,
    requiredGpa,
    suggestionText,
    shortHint,
    isWarn,
    isAchieved,
  };
}

interface GpaTargetCardProps {
  semesterGpa4: number;
  semesterGpa10: number;
  semesterCredits: number;
  cumulativeGpa4: number;
  cumulativeCredits: number;
  remainingCredits: number;
  targetGpa: number;
  onTargetGpaChange: (value: number) => void;
}

export default function GpaTargetCard({
  semesterGpa4,
  semesterGpa10,
  semesterCredits,
  cumulativeGpa4,
  cumulativeCredits,
  remainingCredits,
  targetGpa,
  onTargetGpaChange,
}: GpaTargetCardProps) {
  const { totalCredits, suggestionText, isWarn } = computeGpaTargetAdvice(
    cumulativeGpa4,
    cumulativeCredits,
    remainingCredits,
    targetGpa,
  );

  return (
    <aside className="pg-study dash-card dash-stack study-target-card gpa-target-card">
      <h2 className="dash-card-title">
        <Target size={19} aria-hidden="true" />
        Kết quả &amp; GPA mục tiêu
      </h2>

      <div className="dash-form-grid">
        <div className="dash-gpa-box">
          <div className="gpa-target-label">GPA học kỳ (thang 4)</div>
          <div className="dash-gpa-big">{semesterGpa4.toFixed(2)}</div>
          <div className="gpa-target-sub">
            Thang 10: {semesterGpa10.toFixed(2)} ({semesterCredits} TC)
          </div>
        </div>

        <div className="dash-gpa-box">
          <div className="gpa-target-label">GPA tích lũy dự kiến</div>
          <div className="dash-gpa-big">{cumulativeGpa4.toFixed(2)}</div>
          <div className="gpa-target-sub">
            Tổng {cumulativeCredits} / {totalCredits} TC
          </div>
        </div>
      </div>

      <label className="dash-field">
        <span className="dash-label">GPA mục tiêu tốt nghiệp (thang 4.00)</span>
        <input
          type="number"
          min={2.0}
          max={4.0}
          step={0.05}
          className="dash-input"
          value={targetGpa}
          onChange={(e) => {
            const val = Number(e.target.value);
            onTargetGpaChange(
              Math.max(0, Math.min(4, Number.isNaN(val) ? 3.2 : val)),
            );
          }}
        />
      </label>

      <div
        className={`gpa-target-advice ${isWarn ? "gpa-target-advice--warn" : "gpa-target-advice--ok"}`}
      >
        {suggestionText}
      </div>
    </aside>
  );
}
