"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronRight,
  ClipboardPaste,
  GraduationCap,
  Target,
} from "lucide-react";
import StudyHero from "@/components/dashboard/StudyHero";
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

const CURRENT_COURSES = MOCK_CURRICULUM_RESPONSE.data.filter((c) => c.status === "dang-hoc");

const STUDY_ACTIONS = [
  { label: "Dán bảng điểm", hint: "Cập nhật kết quả học tập của bạn", href: "/dashboard/gpa", icon: ClipboardPaste },
  { label: "Đặt mục tiêu GPA", hint: "Tính điểm cần đạt cho các môn còn lại", href: "/dashboard/gpa", icon: Target },
  { label: "Môn còn thiếu để tốt nghiệp", hint: "Đối chiếu với chương trình đào tạo", href: "/dashboard/curriculum", icon: GraduationCap },
  { label: "Mở thư viện tài liệu", hint: "Tìm giáo trình, đề thi và bài giảng", href: "/dashboard/library", icon: BookOpen },
];

export default function DashboardStudyPage() {
  const [summary, setSummary] = useState<GradesSummaryData | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<(typeof CURRENT_COURSES)[number] | null>(null);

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
        <StudyHero summary={summary} loading={summaryLoading} error={summaryError} />

        <div className="study-hub-body">
          <section className="dash-card study-active-courses" aria-labelledby="study-active-title">
            <div className="dash-card-head">
              <div>
                <div className="study-active-heading">
                  <h2 id="study-active-title" className="dash-card-title">
                    <CalendarDays size={19} aria-hidden="true" />
                    Môn đang học ({activeCourses.length})
                  </h2>
                  <span className="dash-badge">Dữ liệu mẫu</span>
                </div>
                <p className="study-section-copy">
                  Danh sách học phần trong {overview.currentSemester}
                </p>
              </div>
              <Link href="/dashboard/schedule" className="study-hub-link">
                Xem lịch học <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>

            <div className="study-mobile-courses">
              <div className="study-mobile-columns" aria-hidden="true"><span>Mã</span><span>Tên môn học</span><span>TC</span></div>
              <ul aria-label="Môn đang học">
                {activeCourses.map((course) => (
                  <li key={course.id}>
                    <button type="button" className="kma-mobile-control study-mobile-course" onClick={() => setSelectedCourse(course)} aria-haspopup="dialog" aria-label={`Chi tiết ${course.name}, ${course.credits} tín chỉ, tiến độ ${course.progress ?? 50}%`}>
                      <span className="study-mobile-code">{course.code}</span>
                      <span className="study-mobile-name">
                        <strong>{course.name}</strong>
                        <span className="study-mobile-progress" aria-hidden="true"><i style={{ width: `${course.progress ?? 50}%` }} /></span>
                      </span>
                      <span className="study-mobile-credits">{course.credits}</span>
                    </button>
                  </li>
                ))}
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
                    <th scope="col">Mã môn</th>
                    <th scope="col">Tên môn học</th>
                    <th scope="col">TC</th>
                    <th scope="col">Hình thức</th>
                    <th scope="col">Tiến độ</th>
                  </tr>
                </thead>
                <tbody>
                  {activeCourses.map((course) => (
                    <tr key={course.id}>
                      <td className="study-course-code">
                        <span className="study-code-chip">{course.code}</span>
                      </td>
                      <td><strong className="study-course-name">{course.name}</strong></td>
                      <td>{course.credits}</td>
                      <td><span className="dash-badge">{course.format ?? "Lý thuyết"}</span></td>
                      <td>
                        <div className="study-course-progress">
                          <div
                            className="dash-bar-track study-exp"
                            role="progressbar"
                            aria-label={`Tiến độ ${course.name}`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={course.progress ?? 50}
                          >
                            {Array.from({ length: 10 }, (_, index) => (
                              <span key={index} aria-hidden="true">
                                <i
                                  className="dash-bar-fill"
                                  style={{ width: `${Math.max(0, Math.min(100, ((course.progress ?? 50) - index * 10) * 10))}%` }}
                                />
                              </span>
                            ))}
                          </div>
                          <span className="study-course-percent">{course.progress ?? 50}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <aside className="dash-card study-actions" aria-labelledby="study-actions-title">
            <h2 id="study-actions-title" className="dash-card-title">Việc nên làm</h2>
            <ul className="study-action-list">
              {STUDY_ACTIONS.map(({ label, hint, href, icon: Icon }) => (
                <li key={label}>
                  <Link href={href} className="study-action">
                    <Icon size={19} aria-hidden="true" />
                    <span><strong>{label}</strong><small>{hint}</small></span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </div>
      <ScrollTopButton />
      <BottomSheet open={selectedCourse !== null} onClose={() => setSelectedCourse(null)} title={selectedCourse?.name ?? "Chi tiết môn học"}>
        {selectedCourse && (
          <dl className="study-course-facts">
            <div><dt>Mã môn</dt><dd>{selectedCourse.code}</dd></div>
            <div><dt>Tín chỉ</dt><dd>{selectedCourse.credits}</dd></div>
            <div><dt>Học kỳ</dt><dd>{selectedCourse.semester}</dd></div>
            <div><dt>Hình thức</dt><dd>{selectedCourse.format ?? "Lý thuyết"}</dd></div>
            <div><dt>Loại học phần</dt><dd>{selectedCourse.category === "bat-buoc" ? "Bắt buộc" : "Tự chọn"}</dd></div>
            <div><dt>Giảng viên</dt><dd>Chưa có thông tin</dd></div>
            <div><dt>Tiến độ</dt><dd>{selectedCourse.progress ?? 50}%</dd></div>
            {selectedCourse.score10 !== undefined && <div><dt>Điểm hệ 10</dt><dd>{selectedCourse.score10.toFixed(1)}</dd></div>}
            {selectedCourse.letterGrade && <div><dt>Điểm chữ</dt><dd>{selectedCourse.letterGrade}</dd></div>}
          </dl>
        )}
      </BottomSheet>
      <style jsx>{`
        .study-mobile-courses { display: none; }
        @media (max-width: 767px) {
          .pg-study--hub .study-hub-body { grid-template-columns: minmax(0, 1fr); }
          .pg-study--hub .study-active-courses { order: -1; }
          .pg-study--hub .study-active-courses > .dash-card-head { flex-wrap: wrap; padding: 12px; }
          .pg-study--hub .study-hub-link { min-height: 40px; }
          .pg-study--hub .study-desktop-courses { display: none; }
          .study-mobile-courses { display: block; padding: 0 12px 12px; }
          .study-mobile-columns,
          .pg-study--hub .study-mobile-course { display: grid; grid-template-columns: 64px minmax(0, 1fr) 28px; gap: 10px; align-items: center; }
          .study-mobile-columns { padding: 8px 10px; color: var(--text-sub); font: 600 0.75rem / 1.5 var(--font-sans); }
          .study-mobile-columns > :last-child { text-align: right; }
          .study-mobile-courses ul { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
          .pg-study--hub .study-mobile-course { width: 100%; min-height: 64px; padding: 10px; text-align: left; border: 1.5px solid var(--border-soft); border-radius: 8px; background: var(--bg-card); color: var(--text-main); }
          .pg-study--hub .study-mobile-course:is(:hover, :focus-visible) { border-color: var(--gold); }
          .study-mobile-code,
          .study-mobile-credits { font: 600 0.75rem / 1.5 var(--font-mono); }
          .study-mobile-code { overflow-wrap: anywhere; }
          .study-mobile-credits { text-align: right; }
          .study-mobile-name { min-width: 0; font: 400 0.8125rem / 1.5 var(--font-sans); }
          .study-mobile-progress { display: block; height: 5px; margin-top: 6px; overflow: hidden; border-radius: 2px; background: var(--bg-sub); }
          .study-mobile-progress i { display: block; height: 100%; background: var(--hero-accent-name); }
          .study-course-facts { margin: 0; }
          .study-course-facts > div { display: grid; grid-template-columns: 110px minmax(0, 1fr); gap: 12px; padding: 12px 0; border-bottom: 1.5px solid var(--border-soft); }
          .study-course-facts dt { color: var(--text-sub); }
          .study-course-facts dd { margin: 0; color: var(--text-main); font-weight: 600; }
        }
      `}</style>
    </main>
  );
}
