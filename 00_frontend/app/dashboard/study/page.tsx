"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import { DataSkeleton, EmptyState, ErrorState } from "@/components/ui/DataStates";
import { type GradesSummaryData } from "@/components/dashboard/OverviewStats";
import { apiFetch } from "@/lib/api";
import { fetchClassSchedule } from "@/lib/classScheduleApi";
import { fetchCurriculum, type CurriculumSummary } from "@/lib/curriculumApi";
import {
  buildCurrentCourses,
  dateRange,
  formatDmy,
  toYmd,
  type StudyCourse,
} from "@/lib/studyData";
import "@/components/dashboard/study-pixel.css";

interface GradesSummaryResponse {
  ok?: boolean;
  message?: string;
  summary: GradesSummaryData | null;
}

interface CurrentCourses {
  courses: StudyCourse[];
  hasSchedule: boolean; // đã nhập lịch qldt chưa
}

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

// Cột "Buổi/tuần": số buổi + phòng, giảng viên (qldt không cho biết lý thuyết hay thực hành).
function placeOf(course: StudyCourse): string {
  return [course.rooms.join(", "), course.lecturers.join(", ")].filter(Boolean).join(" · ");
}

export default function DashboardStudyPage() {
  const router = useRouter();
  const [summary, setSummary] = useState<GradesSummaryData | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState(false);
  const [program, setProgram] = useState<CurriculumSummary | null>(null);
  const [current, setCurrent] = useState<CurrentCourses | null>(null);
  const [coursesError, setCoursesError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [selectedCourse, setSelectedCourse] = useState<StudyCourse | null>(null);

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

  // Môn đang học: lịch nhập qldt (bắt buộc) + chương trình đào tạo (chỉ để tra tín chỉ, lỗi thì hiện "—").
  useEffect(() => {
    let cancelled = false;

    const curriculumP = fetchCurriculum().catch(() => null);
    curriculumP.then((c) => { if (!cancelled) setProgram(c?.summary ?? null); });
    Promise.all([fetchClassSchedule(), curriculumP])
      .then(([classes, curriculum]) => {
        if (cancelled) return;
        const creditsByCode = new Map<string, number>();
        for (const c of curriculum?.courses ?? []) creditsByCode.set(c.code.toUpperCase(), c.credits);
        setCurrent({
          courses: buildCurrentCourses(classes, toYmd(new Date()), creditsByCode),
          hasSchedule: classes.length > 0,
        });
        setCoursesError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setCoursesError(
          err instanceof Error && err.message ? err.message : "Không thể tải lịch học đã nhập.",
        );
      });

    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  function handleRetryCourses() {
    setCurrent(null);
    setCoursesError(null);
    setReloadTick((n) => n + 1);
  }

  const activeCourses = current?.courses ?? [];
  const semesterRange = dateRange(activeCourses.map((c) => ({ validFrom: c.from, validTo: c.to })));
  const coursesLoading = current === null && coursesError === null;

  return (
    <main className="dash-main pg-study pg-study--hub">
      <div className="dash-stack">
        <StudyPageHeader
          as="h1"
          subtitle="Theo dõi GPA, môn đang học và lộ trình tín chỉ KMA."
        />

        <StudyHero
          summary={summary}
          program={program}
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
                    MÔN ĐANG HỌC{current ? ` (${activeCourses.length})` : ""}
                  </h2>
                </div>
                <p className="study-section-copy">
                  {semesterRange
                    ? `Học kỳ từ ${formatDmy(semesterRange.from)} đến ${formatDmy(semesterRange.to)}`
                    : "Các môn có lịch học hiệu lực hôm nay"}
                </p>
              </div>
              <Link href="/dashboard/schedule" className="study-hub-link">
                Lịch học <ChevronRight size={15} strokeWidth={2.6} aria-hidden="true" />
              </Link>
            </div>

            {coursesLoading && <DataSkeleton variant="table" count={3} />}
            {coursesError !== null && (
              <ErrorState
                title="Không thể tải môn đang học"
                message={coursesError}
                onRetry={handleRetryCourses}
              />
            )}
            {current && !current.hasSchedule && (
              <EmptyState
                title="Chưa nhập lịch học"
                description="Dán thời khóa biểu từ qldt để xem các môn đang học và tiến độ."
                actionLabel="Nhập lịch từ qldt"
                onAction={() => router.push("/dashboard/schedule")}
              />
            )}
            {current && current.hasSchedule && activeCourses.length === 0 && (
              <EmptyState
                title="Hôm nay không có môn nào đang học"
                description="Lịch đã nhập không có buổi nào còn hiệu lực hôm nay. Có thể học kỳ đã kết thúc hoặc chưa bắt đầu."
                actionLabel="Xem lịch học"
                onAction={() => router.push("/dashboard/schedule")}
              />
            )}

            {activeCourses.length > 0 && (
              <>
                <div className="study-mobile-courses">
                  <div className="study-mobile-columns" aria-hidden="true">
                    <span>Mã</span>
                    <span>Tên môn học</span>
                    <span>TC</span>
                  </div>
                  <ul aria-label="Môn đang học">
                    {activeCourses.map((course) => {
                      const isSelected = selectedCourse?.key === course.key;
                      return (
                        <li key={course.key}>
                          <button
                            type="button"
                            className={`kma-mobile-control study-mobile-course ${isSelected ? "is-selected" : ""}`}
                            onClick={() => setSelectedCourse(course)}
                            aria-haspopup="dialog"
                            aria-label={`Chi tiết ${course.name}, ${course.credits ?? "chưa rõ"} tín chỉ, tiến độ ${course.progress}%`}
                          >
                            <span className="study-code-chip study-mobile-code">
                              {course.code || "—"}
                            </span>
                            <span className="study-mobile-name">
                              <strong>{course.name}</strong>
                              <span className="study-mobile-meta">
                                <span className="study-format-chip study-format-chip--theory">
                                  {course.sessionsPerWeek} buổi/tuần
                                </span>
                                <span className="study-mobile-pct">{course.progress}%</span>
                              </span>
                              <span className="study-mobile-progress" aria-hidden="true">
                                <i style={{ width: `${course.progress}%` }} />
                              </span>
                            </span>
                            <span className="study-mobile-credits">
                              {course.credits ?? "—"}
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
                        <th scope="col">Buổi/tuần</th>
                        <th scope="col">Tiến độ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeCourses.map((course) => {
                        const isSelected = selectedCourse?.key === course.key;
                        const place = placeOf(course);

                        return (
                          <tr
                            key={course.key}
                            className={isSelected ? "is-selected" : undefined}
                            onClick={() => setSelectedCourse(course)}
                          >
                            <td className="study-course-code">
                              <span className="study-code-chip">{course.code || "—"}</span>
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
                              {course.credits ?? "—"}
                            </td>
                            <td>
                              <span className="study-format-chip study-format-chip--theory">
                                {course.sessionsPerWeek} buổi
                              </span>
                              {place && <small className="study-course-place">{place}</small>}
                            </td>
                            <td>
                              <div className="study-course-progress">
                                <div
                                  className="dash-bar-track study-exp"
                                  role="progressbar"
                                  aria-label={`Tiến độ ${course.name}`}
                                  aria-valuemin={0}
                                  aria-valuemax={100}
                                  aria-valuenow={course.progress}
                                >
                                  <span
                                    className="dash-bar-fill"
                                    style={{ width: `${course.progress}%` }}
                                  />
                                </div>
                                <span className="study-course-percent">{course.progress}%</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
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
                <span className="study-code-chip">{selectedCourse.code || "—"}</span>
              </dd>
            </div>
            <div>
              <dt>Tín chỉ</dt>
              <dd>{selectedCourse.credits ?? "—"}</dd>
            </div>
            <div>
              <dt>Số buổi/tuần</dt>
              <dd>{selectedCourse.sessionsPerWeek}</dd>
            </div>
            <div>
              <dt>Phòng</dt>
              <dd>{selectedCourse.rooms.join(", ") || "Chưa có thông tin"}</dd>
            </div>
            <div>
              <dt>Giảng viên</dt>
              <dd>{selectedCourse.lecturers.join(", ") || "Chưa có thông tin"}</dd>
            </div>
            <div>
              <dt>Thời gian học</dt>
              <dd>
                {formatDmy(selectedCourse.from)} – {formatDmy(selectedCourse.to)}
              </dd>
            </div>
            <div>
              <dt>Tiến độ</dt>
              <dd>{selectedCourse.progress}%</dd>
            </div>
          </dl>
        )}
      </BottomSheet>
    </main>
  );
}
