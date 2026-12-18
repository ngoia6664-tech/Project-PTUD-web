"use client";

import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { StudyPageHeader } from "@/components/dashboard/StudyTabs";
import CurriculumProgress from "@/components/dashboard/CurriculumProgress";
import CurriculumBlockList from "@/components/dashboard/CurriculumBlockList";
import QldtImportPanel from "@/components/dashboard/QldtImportPanel";
import ScrollTopButton from "@/components/ui/ScrollTopButton";
import KmaSelect from "@/components/ui/KmaSelect";
import { DataSkeleton, EmptyState, ErrorState } from "@/components/ui/DataStates";
import { apiFetch } from "@/lib/api";
import {
  COHORT_PATTERN,
  fetchCurriculum,
  importCurriculum,
  suggestCohort,
  type CurriculumData,
} from "@/lib/curriculumApi";
import "@/components/dashboard/study-pixel.css";
import "@/components/dashboard/curriculum-pixel.css";

type StatusFilter = "all" | "completed" | "pending";
const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "completed", label: "Đã qua" },
  { value: "pending", label: "Chưa học" },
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
  // null = người dùng chưa sửa ô khóa, dùng khóa đã lưu hoặc gợi ý.
  const [cohortEdit, setCohortEdit] = useState<string | null>(null);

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
  const savedCohort = data.courses.find((course) => course.cohort)?.cohort ?? "";
  const suggested = suggestCohort(studentCode);
  const cohort = cohortEdit ?? (savedCohort || suggested);
  const cohortValid = COHORT_PATTERN.test(cohort.trim().toUpperCase());
  const showCohortError = cohort.trim() !== "" && !cohortValid;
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
                    <label className="curr-import-label" htmlFor="curr-cohort-input">Khóa của bạn</label>
                    <input
                      id="curr-cohort-input"
                      type="text"
                      className="curr-cohort-input"
                      maxLength={4}
                      autoComplete="off"
                      value={cohort}
                      aria-invalid={showCohortError}
                      aria-describedby={showCohortError ? "curr-cohort-error" : "curr-cohort-hint"}
                      onChange={(event) => setCohortEdit(event.target.value)}
                    />
                    <small id="curr-cohort-hint">
                      Ví dụ CT9, AT21.{" "}
                      {showSuggestHint && `Gợi ý từ mã sinh viên ${studentCode.trim().slice(0, 4)}: ${suggested}. Sửa nếu chưa đúng.`}
                    </small>
                    {showCohortError && (
                      <p id="curr-cohort-error" className="curr-import-error" role="alert">
                        Khóa không hợp lệ (ví dụ CT9, AT21).
                      </p>
                    )}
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
              <p className={`curr-cohort-chip ${savedCohort ? "" : "is-unknown"}`}>
                {savedCohort ? `Khóa ${savedCohort}` : "Chưa rõ khóa — nhập lại để ghi khóa"}
              </p>
              {data.summary && <CurriculumProgress summary={data.summary} />}
              <p className="curr-completion-note">Đã qua = có trong bảng điểm đã lưu và không bị F</p>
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
