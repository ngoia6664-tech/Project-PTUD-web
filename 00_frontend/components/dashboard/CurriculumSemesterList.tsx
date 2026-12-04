"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { Course, CourseStatus } from "@/lib/mock/dashboard";

/**
 * Danh sách học phần nhóm theo từng học kỳ kèm trạng thái (Đã học / Đang học / Chưa học).
 */

interface CurriculumSemesterListProps {
  courses: Course[];
  allCourses?: Course[];
  selectedSemester?: number | "all";
}

const STATUS_META: Record<
  CourseStatus,
  { label: string; badgeClass: string }
> = {
  "da-hoc": { label: "Đã học", badgeClass: "dash-badge--jade" },
  "dang-hoc": { label: "Đang học", badgeClass: "dash-badge--gold" },
  "chua-hoc": { label: "Chưa học", badgeClass: "" },
};

export default function CurriculumSemesterList({
  courses,
  allCourses = courses,
  selectedSemester = "all",
}: CurriculumSemesterListProps) {
  const [expandedSemesters, setExpandedSemesters] = useState<Record<number, boolean>>({});
  const semesters = Array.from(new Set(courses.map((c) => c.semester))).sort(
    (a, b) => a - b,
  );

  if (semesters.length === 0) {
    return (
      <div className="dash-state-box">
        <p style={{ margin: 0 }}>Không có học phần nào khớp bộ lọc trạng thái.</p>
      </div>
    );
  }

  return (
    <ul className="dash-stack study-semester-list">
      {semesters.map((semester) => {
        const list = courses.filter((c) => c.semester === semester);
        const semesterCourses = allCourses.filter((c) => c.semester === semester);
        const totalCredits = semesterCourses.reduce((sum, c) => sum + c.credits, 0);
        const doneCredits = semesterCourses
          .filter((c) => c.status === "da-hoc")
          .reduce((sum, c) => sum + c.credits, 0);
        const percent =
          totalCredits > 0 ? Math.round((doneCredits / totalCredits) * 100) : 0;
        const isCurrent = semesterCourses.some((c) => c.status === "dang-hoc");
        const isOpen = expandedSemesters[semester] ?? (selectedSemester === "all" ? isCurrent : semester === selectedSemester);

        return (
          <li key={semester} aria-current={isCurrent ? "true" : undefined}>
            <section
              className={`dash-card study-semester${isCurrent ? " study-semester--current" : ""}`}
              aria-labelledby={`study-semester-${semester}`}
              data-mobile-open={isOpen}
            >
              <div className="dash-card-head study-semester-head">
                <div className="study-semester-heading">
                  <h3 id={`study-semester-${semester}`} className="dash-card-title">
                    <span className="study-semester-desktop-title">Học kỳ {semester}</span>
                    <button
                      type="button"
                      className="study-semester-toggle"
                      aria-expanded={isOpen}
                      aria-controls={`study-semester-courses-${semester}`}
                      onClick={() => setExpandedSemesters((previous) => ({ ...previous, [semester]: !isOpen }))}
                    >
                      Học kỳ {semester}
                      <ChevronDown size={18} aria-hidden="true" />
                    </button>
                  </h3>
                </div>
                <div className="study-semester-progress">
                  <span className="study-semester-credits">
                    <strong>{doneCredits} / {totalCredits}</strong> TC đã học
                  </span>
                  <div
                    className="dash-bar-track study-exp"
                    role="progressbar"
                    aria-label={`Tín chỉ đã học trong học kỳ ${semester}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={percent}
                    aria-valuetext={`${doneCredits} trên ${totalCredits} tín chỉ`}
                  >
                    <div className="dash-bar-fill" style={{ width: `${percent}%` }} />
                  </div>
                </div>
              </div>

              <div id={`study-semester-courses-${semester}`} className="dash-table-wrap">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th scope="col">Mã HP</th>
                      <th scope="col">Tên học phần</th>
                      <th scope="col">Tín chỉ</th>
                      <th scope="col">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((course) => {
                      const statusInfo = STATUS_META[course.status];
                      return (
                        <tr key={course.id}>
                          <td className="study-course-code">
                            <span className="study-code-chip">{course.code}</span>
                          </td>
                          <td>
                            <strong className="study-course-name">{course.name}</strong>
                            <span className="study-course-detail">
                              {course.category === "bat-buoc" ? "Bắt buộc" : "Tự chọn"}
                              {course.letterGrade && (
                                <span className="study-course-grade">
                                  {" · "}{course.score10?.toFixed(1) ?? "—"} ({course.letterGrade})
                                </span>
                              )}
                            </span>
                          </td>
                          <td className="study-course-credits">{course.credits}</td>
                          <td>
                            <span className={`dash-badge study-course-status study-course-status--${course.status} ${statusInfo.badgeClass}`}>
                              {statusInfo.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </li>
        );
      })}
      <style jsx>{`
        .study-semester-toggle { display: none; }
        @media (max-width: 767px) {
          :global(.pg-study--curriculum) .study-semester[data-mobile-open="false"] .dash-table-wrap { display: none; }
          .study-semester-desktop-title { display: none; }
          :global(.pg-study--curriculum) .study-semester-head { display: block; padding: 8px 12px; }
          :global(.pg-study--curriculum) .study-semester-heading,
          :global(.pg-study--curriculum) .study-semester-heading h3 { display: block; width: 100%; }
          .study-semester-toggle { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 44px; padding: 6px 2px; border: 0; border-radius: 4px; background: var(--bg-sub); color: var(--text-main); font: 700 1.05rem / 1.5 var(--font-serif); text-align: left; cursor: pointer; }
          .study-semester-toggle:focus-visible { outline: 3px solid var(--gold); outline-offset: 2px; }
          .study-semester-toggle[aria-expanded="true"] > :global(svg) { transform: rotate(180deg); }
          :global(.pg-study--curriculum) .study-semester-progress { padding: 0 2px 6px; gap: 8px; }
        }
      `}</style>
    </ul>
  );
}
