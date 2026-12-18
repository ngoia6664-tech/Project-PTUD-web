"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { StudyPageHeader } from "@/components/dashboard/StudyTabs";
import CurriculumProgress from "@/components/dashboard/CurriculumProgress";
import CurriculumBlockList from "@/components/dashboard/CurriculumBlockList";
import QldtImportPanel from "@/components/dashboard/QldtImportPanel";
import ScrollTopButton from "@/components/ui/ScrollTopButton";
import KmaSelect from "@/components/ui/KmaSelect";
import { DataSkeleton, EmptyState, ErrorState } from "@/components/ui/DataStates";
import { apiFetch } from "@/lib/api";
import { fetchCurriculum, importCurriculum, type CurriculumData } from "@/lib/curriculumApi";
import { MAJORS, getCohortsOf, isValidCohort, majorOf, suggestCohort } from "@/lib/cohorts";
import "@/components/dashboard/study-pixel.css";
import "@/components/dashboard/curriculum-pixel.css";

type StatusFilter = "all" | "completed" | "pending";
const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "completed", label: "Hoàn thành" },
  { value: "pending", label: "Chưa hoàn thành" },
];

export default function DashboardCurriculumPage() {
  const [data, setData] = useState<CurriculumData>({ courses: [], summary: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const [importOpen, setImportOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [studentCode, setStudentCode] = useState("");
  // null = người dùng chưa chọn, dùng khóa đã lưu hoặc gợi ý.
  const [cohortEdit, setCohortEdit] = useState<string | null>(null);
  const [majorEdit, setMajorEdit] = useState<string | null>(null);

  // Lấy mã sinh viên chỉ để gợi ý khóa; lỗi thì bỏ qua, người dùng tự nhập.
  useEffect(() => {
    let active = true;
    apiFetch<{ user?: { student_code?: string } }>("/auth/me", { method: "GET" })
      .then((res) => { if (active) setStudentCode(res?.user?.student_code ?? ""); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    fetchCurriculum().then((result) => {
      if (!active) return;
      setData(result);
      setError("");
      setLoading(false);
    }).catch((err: unknown) => {
      if (!active) return;
      setError(err instanceof Error ? err.message : "Không thể tải chương trình đào tạo.");
      setLoading(false);
    });
    return () => { active = false; };
  }, [reloadTick]);

  function reload() {
    setLoading(true);
    setError("");
    setReloadTick((tick) => tick + 1);
  }

  const keyword = query.trim().toLocaleLowerCase("vi");
  const filteredCourses = data.courses.filter((course) => {
    if (statusFilter === "completed" && !course.completed) return false;
    if (statusFilter === "pending" && course.completed) return false;
    return `${course.code} ${course.name}`.toLocaleLowerCase("vi").includes(keyword);
  });
  const hasData = data.courses.length > 0;

  // Ưu tiên: người dùng đã sửa > khóa đã lưu > gợi ý từ mã sinh viên.
  const savedCohort = data.courses[0]?.cohort ?? "";
  const suggested = suggestCohort(studentCode);
  const cohort = cohortEdit ?? (savedCohort || suggested);
  const cohortValid = isValidCohort(cohort);
  const major = majorEdit ?? majorOf(cohort);
  const showSuggestHint = cohortEdit === null && !savedCohort && suggested !== "";

  return (
    <>
      <main className="dash-main pg-study pg-study--curriculum">
        <div className="dash-stack">
          <StudyPageHeader as="h1" subtitle="Khung chương trình đã nhập từ qldt" />
          {hasData && (
            <div className="curr-import-actions">
              <button
                type="button"
                className="curr-secondary-btn"
                disabled={importing}
                aria-expanded={importOpen}
                aria-controls="curr-import-content"
                onClick={() => setImportOpen((open) => !open)}
              >
                {importOpen ? "Thu gọn nhập liệu" : "Nhập lại"}
              </button>
            </div>
          )}
          {/* Giữ panel sau lần nhập thành công để sinh viên đọc được kết quả nhập. */}
          {(importOpen || (!loading && !error && !hasData)) && (
            <div id="curr-import-content">
              <QldtImportPanel
                title="Nhập chương trình từ qldt"
                prefix="curr"
                instructions={[
                  "1. Mở trang Chương trình đào tạo trên qldt",
                  "2. Ctrl+A, Ctrl+C",
                  "3. Dán vào đây, bấm Nhập",
                ]}
                onImport={(content) => importCurriculum(content, cohort)}
                submitDisabled={!cohortValid}
                extraFields={
                  <div className="curr-cohort-field">
                    <span className="curr-import-label">Ngành và khóa của bạn</span>
                    <div className="curr-cohort-row">
                      <KmaSelect
                        ariaLabel="Ngành"
                        value={major}
                        onChange={(value) => {
                          setMajorEdit(value);
                          setCohortEdit(""); // đổi ngành thì bỏ khóa cũ
                        }}
                        options={MAJORS.map((item) => ({ value: item.code, label: `${item.code} - ${item.label}` }))}
                      />
                      <KmaSelect
                        ariaLabel="Khóa"
                        value={cohort}
                        onChange={setCohortEdit}
                        options={getCohortsOf(major).map((item) => ({ value: item, label: item }))}
                      />
                    </div>
                    <small id="curr-cohort-hint">
                      Chọn ngành rồi chọn khóa của bạn.{" "}
                      {showSuggestHint && `Gợi ý từ mã sinh viên ${studentCode.trim().slice(0, 4)}: ${suggested}. Sửa nếu chưa đúng.`}
                    </small>
                  </div>
                }
                onBusyChange={setImporting}
                onImported={() => {
                  setImportOpen(true);
                  reload();
                }}
              />
            </div>
          )}
          {loading ? <DataSkeleton variant="table" count={5} /> : error ? (
            <ErrorState title="Không thể tải chương trình đào tạo" message={error} onRetry={reload} />
          ) : !hasData ? (
            <EmptyState title="Chưa có dữ liệu chương trình học" description="Sao chép chương trình đào tạo của bạn trên qldt rồi nhập vào ô phía trên." />
          ) : (
            <>
              <p className="curr-cohort-chip">Khóa {savedCohort}</p>
              {data.summary && <CurriculumProgress summary={data.summary} />}
              <p className="curr-completion-note">
                {data.summary && data.summary.completedCourses > 0 ? (
                  <>Hoàn thành = môn có trong bảng điểm đã lưu (đối chiếu theo TÊN môn) và không bị F. Thi trượt thì môn vẫn là Chưa hoàn thành cho tới khi học lại và qua.</>
                ) : (
                  <>
                    Chưa có môn nào được đối chiếu. <Link href="/dashboard/gpa">Nhập điểm ở trang GPA</Link> rồi
                    bấm Lưu bảng điểm. Môn được đối chiếu theo TÊN môn, nên tên cần giống chương trình đào tạo.
                  </>
                )}
              </p>
              <section className="curr-filter-box" aria-label="Bộ lọc chương trình đào tạo">
                <div className="curr-filter-top">
                  <div className="curr-search" role="search">
                    <Search size={16} strokeWidth={2.5} aria-hidden="true" />
                    <input
                      type="search"
                      className="curr-search-input"
                      placeholder="Tìm mã môn hoặc tên học phần..."
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      aria-label="Tìm kiếm môn học"
                    />
                    {query && (
                      <button
                        type="button"
                        className="curr-search-clear"
                        aria-label="Xóa từ khóa tìm kiếm"
                        onClick={() => setQuery("")}
                      >
                        <X size={13} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <span className="curr-filter-count">Hiển thị {filteredCourses.length}/{data.courses.length} học phần</span>
                </div>
                <div className="curr-mobile-filters">
                  <KmaSelect<StatusFilter>
                    value={statusFilter}
                    onChange={setStatusFilter}
                    ariaLabel="Lọc theo trạng thái"
                    options={FILTERS}
                  />
                </div>
                <div className="curr-filter-row">
                  <span className="curr-filter-label">Trạng thái</span>
                  <div className="curr-chip-group" role="group" aria-label="Lọc môn theo trạng thái">
                    {FILTERS.map((filter) => (
                      <button
                        key={filter.value}
                        type="button"
                        aria-pressed={statusFilter === filter.value}
                        className={`curr-chip ${statusFilter === filter.value ? "is-active" : ""}`}
                        onClick={() => setStatusFilter(filter.value)}
                      >
                        {filter.label}
                      </button>
                    ))}
                  </div>
                </div>
              </section>
              {filteredCourses.length === 0 ? (
                <EmptyState
                  title="Không tìm thấy học phần phù hợp"
                  description="Thử xóa từ khóa hoặc chọn trạng thái khác."
                  actionLabel="Đặt lại bộ lọc"
                  onAction={() => {
                    setQuery("");
                    setStatusFilter("all");
                  }}
                />
              ) : (
                <CurriculumBlockList courses={filteredCourses} allCourses={data.courses} />
              )}
            </>
          )}
        </div>
      </main>
      <ScrollTopButton />
    </>
  );
}
