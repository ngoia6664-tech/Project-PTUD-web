"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CalendarDays,
  ChevronRight,
  ClipboardPaste,
  GraduationCap,
  Target,
} from "lucide-react";
import StudyHero from "@/components/dashboard/StudyHero";
import { StudyPageHeader } from "@/components/dashboard/StudyTabs";
import BottomSheet from "@/components/ui/BottomSheet";
import ScrollTopButton from "@/components/ui/ScrollTopButton";
import { type GradesSummaryData } from "@/components/dashboard/OverviewStats";
import { apiFetch } from "@/lib/api";
import {
  MOCK_CURRICULUM_RESPONSE,
  MOCK_OVERVIEW_RESPONSE,
} from "@/lib/mock/dashboard";
import "@/components/dashboard/study-pixel.css";

interface GradesSummaryResponse {
  ok?: boolean;
  message?: string;
  summary: GradesSummaryData | null;
}

const CURRENT_COURSES = MOCK_CURRICULUM_RESPONSE.data.filter(
  (c) => c.status === "dang-hoc",
);

const STUDY_ACTIONS = [
  {
    label: "Dán bảng điểm",
    hint: "Cập nhật kết quả học tập của bạn",
    href: "/dashboard/gpa",
    icon: ClipboardPaste,
  },
  {
    label: "Đặt mục tiêu GPA",
    hint: "Tính điểm cần đạt cho các môn còn lại",
    href: "/dashboard/gpa",
    icon: Target,
  },
  {
    label: "Môn còn thiếu để tốt nghiệp",
    hint: "Đối chiếu với chương trình đào tạo",
    href: "/dashboard/curriculum",
    icon: GraduationCap,
  },
  {
    label: "Mở thư viện tài liệu",
    hint: "Tìm giáo trình, đề thi và bài giảng",
    href: "/dashboard/library",
    icon: BookOpen,
  },
];

function getFormatVariant(format?: string): "theory" | "lab" | "mixed" {
  if (!format || format === "Lý thuyết") return "theory";
  if (format === "Thực hành") return "lab";
  return "mixed";
}

export default function DashboardStudyPage() {
  const [summary, setSummary] = useState<GradesSummaryData | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<
    (typeof CURRENT_COURSES)[number] | null
  >(null);

  useEffect(() => {
    let cancelled = false;

    apiFetch<GradesSummaryResponse>("/grades/summary", { method: "GET" })
      .then((res) => {
        if (cancelled) return;
        setSummary(res?.summary ?? null);
        setSummaryError(false);
      })
      .catch(() => {
        if (cancelled) return;
        setSummary(null);
        setSummaryError(true);
      })
      .finally(() => {
        if (!cancelled) setSummaryLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const overview = MOCK_OVERVIEW_RESPONSE.data;
  const activeCourses = CURRENT_COURSES;

  return (
    <main className="dash-main pg-study pg-study--hub">
      <div className="dash-stack">
        <StudyPageHeader
          as="h1"
          subtitle="Theo dõi GPA, môn đang học và lộ trình tín chỉ KMA."
        />

        <StudyHero
          summary={summary}
          loading={summaryLoading}
          error={summaryError}
        />

        <div className="study-hub-body">
          <section
            className="dash-card study-active-courses"
            aria-labelledby="study-active-title"
          >
            <div className="dash-card-head">
              <div>
                <div className="study-active-heading">
                  <h2 id="study-active-title" className="dash-card-title">
                    <CalendarDays size={18} strokeWidth={2.5} aria-hidden="true" />
                    MÔN ĐANG HỌC ({activeCourses.length})
                  </h2>
                  <span className="study-sample-tag">Dữ liệu mẫu</span>
                </div>
                <p className="study-section-copy">
                  Danh sách học phần trong {overview.currentSemester}
                </p>
              </div>
              <Link href="/dashboard/schedule" className="study-hub-link">
                Lịch học <ChevronRight size={15} strokeWidth={2.6} aria-hidden="true" />
              </Link>
            </div>

            <div className="study-mobile-courses">
              <div className="study-mobile-columns" aria-hidden="true">
                <span>Mã</span>
                <span>Tên môn học</span>
                <span>TC</span>
              </div>
              <ul aria-label="Môn đang học">
                {activeCourses.map((course) => {
                  const pct = course.progress ?? 50;
                  const formatText = course.format ?? "Lý thuyết";
                  const formatVariant = getFormatVariant(formatText);
                  const isSelected = selectedCourse?.id === course.id;
                  return (
                    <li key={course.id}>
                      <button
                        type="button"
                        className={`kma-mobile-control study-mobile-course ${isSelected ? "is-selected" : ""}`}
                        onClick={() => setSelectedCourse(course)}
                        aria-haspopup="dialog"
                        aria-label={`Chi tiết ${course.name}, ${course.credits} tín chỉ, tiến độ ${pct}%`}
                      >
                        <span className="study-code-chip study-mobile-code">
                          {course.code}
                        </span>
                        <span className="study-mobile-name">
                          <strong>{course.name}</strong>
                          <span className="study-mobile-meta">
                            <span
                              className={`study-format-chip study-format-chip--${formatVariant}`}
                            >
                              {formatText}
                            </span>
                            <span className="study-mobile-pct">{pct}%</span>
                          </span>
                          <span className="study-mobile-progress" aria-hidden="true">
                            <i style={{ width: `${pct}%` }} />
                          </span>
                        </span>
                        <span className="study-mobile-credits">
                          {course.credits}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="dash-table-wrap study-desktop-courses">
              <table className="dash-table">
                <colgroup>
                  <col className="study-col-code" />
                  <col />
                  <col className="study-col-credits" />
                  <col className="study-col-format" />
                  <col className="study-col-progress" />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col">Mã</th>
                    <th scope="col">Tên môn</th>
                    <th scope="col">TC</th>
                    <th scope="col">Loại</th>
                    <th scope="col">Tiến độ</th>
                  </tr>
                </thead>
                <tbody>
                  {activeCourses.map((course) => {
                    const pct = course.progress ?? 50;
                    const formatText = course.format ?? "Lý thuyết";
                    const formatVariant = getFormatVariant(formatText);
                    const isSelected = selectedCourse?.id === course.id;

                    return (
                      <tr
                        key={course.id}
                        className={isSelected ? "is-selected" : undefined}
                        onClick={() => setSelectedCourse(course)}
                      >
                        <td className="study-course-code">
                          <span className="study-code-chip">{course.code}</span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="study-course-btn"
                            aria-haspopup="dialog"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedCourse(course);
                            }}
                          >
                            <strong className="study-course-name">
                              {course.name}
                            </strong>
                          </button>
                        </td>
                        <td className="study-course-credits">
                          {course.credits}
                        </td>
                        <td>
                          <span
                            className={`study-format-chip study-format-chip--${formatVariant}`}
                          >
                            {formatText}
                          </span>
                        </td>
                        <td>
                          <div className="study-course-progress">
                            <div
                              className="dash-bar-track study-exp"
                              role="progressbar"
                              aria-label={`Tiến độ ${course.name}`}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-valuenow={pct}
                            >
                              <span
                                className="dash-bar-fill"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="study-course-percent">{pct}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <aside
            className="dash-card study-actions"
            aria-labelledby="study-actions-title"
          >
            <h2 id="study-actions-title" className="dash-card-title">
              Việc nên làm
            </h2>
            <ul className="study-action-list">
              {STUDY_ACTIONS.map(({ label, hint, href, icon: Icon }) => (
                <li key={label}>
                  <Link href={href} className="study-action">
                    <span className="study-action-icon" aria-hidden="true">
                      <Icon size={17} strokeWidth={2.4} />
                    </span>
                    <span>
                      <strong>{label}</strong>
                      <small>{hint}</small>
                    </span>
                    <ChevronRight size={16} strokeWidth={2.5} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </div>

      <ScrollTopButton />

      <BottomSheet
        open={selectedCourse !== null}
        onClose={() => setSelectedCourse(null)}
        title={selectedCourse?.name ?? "Chi tiết môn học"}
      >
        {selectedCourse && (
          <dl className="study-course-facts">
            <div>
              <dt>Mã môn</dt>
              <dd>
                <span className="study-code-chip">{selectedCourse.code}</span>
              </dd>
            </div>
            <div>
              <dt>Tín chỉ</dt>
              <dd>{selectedCourse.credits}</dd>
            </div>
            <div>
              <dt>Học kỳ</dt>
              <dd>Học kỳ {selectedCourse.semester}</dd>
            </div>
            <div>
              <dt>Hình thức</dt>
              <dd>{selectedCourse.format ?? "Lý thuyết"}</dd>
            </div>
            <div>
              <dt>Loại học phần</dt>
              <dd>
                {selectedCourse.category === "bat-buoc"
                  ? "Bắt buộc"
                  : "Tự chọn"}
              </dd>
            </div>
            <div>
              <dt>Giảng viên</dt>
              <dd>Chưa có thông tin</dd>
            </div>
            <div>
              <dt>Tiến độ</dt>
              <dd>{selectedCourse.progress ?? 50}%</dd>
            </div>
            {selectedCourse.score10 !== undefined && (
              <div>
                <dt>Điểm hệ 10</dt>
                <dd>{selectedCourse.score10.toFixed(1)}</dd>
              </div>
            )}
            {selectedCourse.letterGrade && (
              <div>
                <dt>Điểm chữ</dt>
                <dd>{selectedCourse.letterGrade}</dd>
              </div>
            )}
          </dl>
        )}
      </BottomSheet>
    </main>
  );
}
