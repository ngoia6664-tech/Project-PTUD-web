"use client";

import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { Course, CourseStatus } from "@/lib/mock/dashboard";
import { getLetterGradeTier } from "./GpaTable";

/**
 * Danh sách học phần nhóm theo từng học kỳ kiểu Neo-brutalism:
 * - Xác định "kỳ hiện tại": kỳ nhỏ nhất có môn "Đang học" (nếu không có thì null).
 * - Mặc định chỉ mở kỳ hiện tại (hoặc kỳ đầu tiên chưa xong nếu không có kỳ hiện tại);
 *   khi lọc theo học kỳ cụ thể thì mở kỳ đó; người dùng có thể gập/mở bất kỳ kỳ nào.
 * - Dưới 1024px: bảng tự xếp dạng thẻ dọc, không vùng cuộn lồng.
 */

interface CurriculumSemesterListProps {
  courses: Course[];
  allCourses?: Course[];
  selectedSemester?: number | "all";
}

const STATUS_LABEL: Record<CourseStatus, string> = {
  "da-hoc": "Hoàn thành",
  "dang-hoc": "Đang học",
  "chua-hoc": "Chưa hoàn thành",
};

export default function CurriculumSemesterList({
  courses,
  allCourses = courses,
  selectedSemester = "all",
}: CurriculumSemesterListProps) {
  const [expandedSemesters, setExpandedSemesters] = useState<
    Record<number, boolean>
  >({});

  const semesters = Array.from(new Set(courses.map((c) => c.semester))).sort(
    (a, b) => a - b,
  );

  // Kỳ hiện tại = kỳ nhỏ nhất có ít nhất 1 môn trạng thái "dang-hoc" trong toàn khung
  const activeSemesters = Array.from(
    new Set(
      allCourses
        .filter((c) => c.status === "dang-hoc")
        .map((c) => c.semester),
    ),
  );
  const currentSemester =
    activeSemesters.length > 0 ? Math.min(...activeSemesters) : null;

  // Nếu không có kỳ hiện tại, mở mặc định kỳ đầu tiên chưa hoàn thành hết
  const firstUnfinishedSemester =
    currentSemester === null
      ? (semesters.find((sem) => {
          const semAll = allCourses.filter((c) => c.semester === sem);
          return semAll.some((c) => c.status !== "da-hoc");
        }) ?? semesters[0] ?? null)
      : null;

  if (semesters.length === 0) {
    return (
      <div className="dash-state-box curr-empty-inline">
        <p>Không có học phần nào khớp bộ lọc trạng thái.</p>
      </div>
    );
  }

  return (
    <ul className="dash-stack curr-sem-list">
      {semesters.map((semester) => {
        const list = courses.filter((c) => c.semester === semester);
        const semesterCourses = allCourses.filter(
          (c) => c.semester === semester,
        );
        const totalCredits = semesterCourses.reduce(
          (sum, c) => sum + c.credits,
          0,
        );
        const doneCredits = semesterCourses
          .filter((c) => c.status === "da-hoc")
          .reduce((sum, c) => sum + c.credits, 0);
        const percent =
          totalCredits > 0 ? Math.round((doneCredits / totalCredits) * 100) : 0;

        const isDone =
          semesterCourses.length > 0 &&
          semesterCourses.every((c) => c.status === "da-hoc");
        const isCurrent =
          currentSemester !== null && semester === currentSemester;
        const stateVariant = isCurrent
          ? "current"
          : isDone
            ? "done"
            : "upcoming";

        const defaultOpen =
          selectedSemester !== "all"
            ? semester === selectedSemester
            : currentSemester !== null
              ? isCurrent
              : semester === firstUnfinishedSemester;

        const isOpen = expandedSemesters[semester] ?? defaultOpen;

        return (
          <li key={semester} aria-current={isCurrent ? "true" : undefined}>
            <section
              className={`curr-sem curr-sem--${stateVariant}`}
              aria-labelledby={`curr-sem-title-${semester}`}
              data-open={isOpen}
            >
              <header className="curr-sem-head">
                <button
                  type="button"
                  className="curr-sem-toggle"
                  aria-expanded={isOpen}
                  aria-controls={`curr-sem-panel-${semester}`}
                  onClick={() =>
                    setExpandedSemesters((previous) => ({
                      ...previous,
                      [semester]: !isOpen,
                    }))
                  }
                >
                  <div className="curr-sem-left">
                    <h3
                      id={`curr-sem-title-${semester}`}
                      className="curr-sem-title"
                    >
                      HỌC KỲ {semester}
                    </h3>
                    {isCurrent && (
                      <span className="curr-here-chip">BẠN Ở ĐÂY</span>
                    )}
                    <span className="curr-sem-count">{list.length} môn</span>
                  </div>

                  <div className="curr-sem-right">
                    <span className="curr-sem-credits">
                      <strong>
                        {doneCredits}/{totalCredits} TC
                      </strong>
                      {isDone && (
                        <Check
                          size={14}
                          strokeWidth={3}
                          className="curr-sem-check"
                          aria-label="Đã hoàn thành kỳ"
                        />
                      )}
                    </span>

                    <div
                      className="curr-sem-bar"
                      role="progressbar"
                      aria-label={`Tín chỉ đã học trong học kỳ ${semester}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={percent}
                      aria-valuetext={`${doneCredits} trên ${totalCredits} tín chỉ`}
                    >
                      <span
                        className="curr-sem-bar-fill"
                        style={{ width: `${percent}%` }}
                      />
                    </div>

                    <span className="curr-sem-chevron" aria-hidden="true">
                      <ChevronDown size={18} strokeWidth={2.6} />
                    </span>
                  </div>
                </button>
              </header>

              {isOpen && (
                <div
                  id={`curr-sem-panel-${semester}`}
                  className="curr-sem-body"
                >
                  <table className="curr-table">
                    <thead>
                      <tr>
                        <th scope="col" className="curr-col-code">
                          Mã HP
                        </th>
                        <th scope="col">Tên học phần</th>
                        <th scope="col" className="curr-col-credits">
                          TC
                        </th>
                        <th scope="col" className="curr-col-grade">
                          Điểm chữ
                        </th>
                        <th scope="col" className="curr-col-status">
                          Trạng thái
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {list.map((course) => {
                        const gradeTier = course.letterGrade
                          ? getLetterGradeTier(course.letterGrade)
                          : "empty";
                        return (
                          <tr key={course.id}>
                            <td data-label="Mã HP" className="curr-td-code">
                              <span className="curr-code-chip">
                                {course.code}
                              </span>
                            </td>
                            <td data-label="Tên học phần" className="curr-td-name">
                              <strong className="curr-course-name">
                                {course.name}
                              </strong>
                              <span className="curr-course-meta">
                                {course.category === "bat-buoc"
                                  ? "Bắt buộc"
                                  : "Tự chọn"}
                                {course.score10 !== undefined && (
                                  <span className="curr-course-score">
                                    {" · "}Hệ 10: {course.score10.toFixed(1)}
                                  </span>
                                )}
                              </span>
                            </td>
                            <td data-label="TC" className="curr-td-credits">
                              {course.credits}
                            </td>
                            <td data-label="Điểm chữ" className="curr-td-grade">
                              {course.letterGrade ? (
                                <span
                                  className={`curr-grade-chip curr-grade-chip--${gradeTier}`}
                                >
                                  {course.letterGrade}
                                </span>
                              ) : (
                                <span className="curr-dash">—</span>
                              )}
                            </td>
                            <td data-label="Trạng thái" className="curr-td-status">
                              <span
                                className={`curr-status-chip curr-status-chip--${course.status}`}
                              >
                                {STATUS_LABEL[course.status]}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </li>
        );
      })}
    </ul>
  );
}
