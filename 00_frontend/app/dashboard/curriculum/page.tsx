"use client";

import { useState } from "react";
import { Search, X } from "lucide-react";
import { StudyPageHeader } from "@/components/dashboard/StudyTabs";
import CurriculumProgress from "@/components/dashboard/CurriculumProgress";
import CurriculumSemesterList from "@/components/dashboard/CurriculumSemesterList";
import ScrollTopButton from "@/components/ui/ScrollTopButton";
import KmaSelect from "@/components/ui/KmaSelect";
import {
  DataSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/ui/DataStates";
import { useDemoState } from "@/components/ui/useDemoState";
import "@/components/dashboard/study-pixel.css";
import "@/components/dashboard/curriculum-pixel.css";
import {
  MOCK_CURRICULUM_RESPONSE,
  MOCK_USER_RESPONSE,
  type CourseStatus,
} from "@/lib/mock/dashboard";

/**
 * Trang Chương trình đào tạo (/dashboard/curriculum) theo Neo-brutalism:
 * - Thanh 3 tab con StudyTabs ở đầu trang (không lặp chỉ số tín chỉ trên header).
 * - Dải vàng StudyBanner (CurriculumProgress) với thanh tiến độ chia 3 đoạn.
 * - Khối bộ lọc gọn viền dày (tìm kiếm + chip kỳ & trạng thái; KmaSelect trên điện thoại).
 * - Thẻ học kỳ có trạng thái + chip "BẠN Ở ĐÂY", mặc định chỉ mở kỳ hiện tại.
 */

type StatusFilter = "all" | CourseStatus;

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Tất cả trạng thái" },
  { value: "da-hoc", label: "Đã học" },
  { value: "dang-hoc", label: "Đang học" },
  { value: "chua-hoc", label: "Chưa học" },
];

export default function DashboardCurriculumPage() {
  const { demoMode, retryDemo } = useDemoState();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [semesterFilter, setSemesterFilter] = useState<number | "all">("all");
  const [query, setQuery] = useState("");

  const allCourses = MOCK_CURRICULUM_RESPONSE.data;
  const user = MOCK_USER_RESPONSE.data;
  const semesters = Array.from(new Set(allCourses.map((c) => c.semester))).sort(
    (a, b) => a - b,
  );

  const keyword = query.trim().toLowerCase();
  const filteredCourses = allCourses.filter((c) => {
    if (statusFilter !== "all" && c.status !== statusFilter) return false;
    if (semesterFilter !== "all" && c.semester !== semesterFilter) return false;
    if (!keyword) return true;
    return (
      c.code.toLowerCase().includes(keyword) ||
      c.name.toLowerCase().includes(keyword)
    );
  });

  function resetAll() {
    setStatusFilter("all");
    setSemesterFilter("all");
    setQuery("");
    retryDemo();
  }

  return (
    <>
      <main className="dash-main pg-study pg-study--curriculum">
        <div className="dash-stack">
          <StudyPageHeader
            as="h1"
            subtitle={`Ngành ${user.majorName} · ${user.cohort}`}
          />

          {demoMode === "loading" ? (
            <DataSkeleton variant="table" count={5} />
          ) : demoMode === "error" ? (
            <ErrorState
              title="Không thể tải chương trình đào tạo"
              message="Chưa thể đồng bộ khung chương trình của ngành. Vui lòng thử lại."
              onRetry={retryDemo}
            />
          ) : demoMode === "empty" ? (
            <EmptyState
              title="Chưa có dữ liệu chương trình học"
              description="Không có học phần nào được tìm thấy cho khóa đào tạo hiện tại."
              actionLabel="Tải lại khung chuẩn"
              onAction={resetAll}
            />
          ) : (
            <>
              <CurriculumProgress courses={allCourses} />

              {/* Khối bộ lọc gọn viền dày: tìm kiếm + kỳ học + trạng thái */}
              <section
                className="curr-filter-box"
                aria-label="Bộ lọc chương trình đào tạo"
              >
                <div className="curr-filter-top">
                  <div className="curr-search" role="search">
                    <Search size={16} strokeWidth={2.5} aria-hidden="true" />
                    <input
                      type="search"
                      className="curr-search-input"
                      placeholder="Tìm mã môn hoặc tên học phần..."
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      aria-label="Tìm kiếm môn học"
                    />
                    {query && (
                      <button
                        type="button"
                        className="curr-search-clear"
                        aria-label="Xóa từ khóa tìm kiếm"
                        onClick={() => setQuery("")}
                      >
                        <X size={13} strokeWidth={2.6} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <span className="curr-filter-count">
                    Hiển thị {filteredCourses.length}/{allCourses.length} học phần
                  </span>
                </div>

                {/* 2 ô KmaSelect trên điện thoại (<768px) */}
                <div className="curr-mobile-filters">
                  <div className="curr-mobile-field">
                    <span>Học kỳ</span>
                    <KmaSelect
                      value={String(semesterFilter)}
                      ariaLabel="Lọc theo học kỳ"
                      onChange={(value) =>
                        setSemesterFilter(
                          value === "all" ? "all" : Number(value),
                        )
                      }
                      options={[
                        { value: "all", label: "Tất cả kỳ" },
                        ...semesters.map((semester) => ({
                          value: String(semester),
                          label: `Học kỳ ${semester}`,
                        })),
                      ]}
                    />
                  </div>
                  <div className="curr-mobile-field">
                    <span>Trạng thái</span>
                    <KmaSelect<StatusFilter>
                      value={statusFilter}
                      onChange={setStatusFilter}
                      ariaLabel="Lọc theo trạng thái"
                      options={FILTERS}
                    />
                  </div>
                </div>

                {/* Chip học kỳ trên máy tính (>=768px) */}
                <div className="curr-filter-row">
                  <span className="curr-filter-label">Học kỳ</span>
                  <div
                    className="curr-chip-group"
                    role="tablist"
                    aria-label="Lọc theo học kỳ"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={semesterFilter === "all"}
                      className={`curr-chip ${
                        semesterFilter === "all" ? "is-active" : ""
                      }`}
                      onClick={() => setSemesterFilter("all")}
                    >
                      Tất cả kỳ
                    </button>
                    {semesters.map((sem) => (
                      <button
                        key={sem}
                        type="button"
                        role="tab"
                        aria-selected={semesterFilter === sem}
                        className={`curr-chip ${
                          semesterFilter === sem ? "is-active" : ""
                        }`}
                        onClick={() => setSemesterFilter(sem)}
                      >
                        Học kỳ {sem}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Chip trạng thái trên máy tính (>=768px) */}
                <div className="curr-filter-row">
                  <span className="curr-filter-label">Trạng thái</span>
                  <div
                    className="curr-chip-group"
                    role="tablist"
                    aria-label="Lọc môn theo trạng thái"
                  >
                    {FILTERS.map((f) => (
                      <button
                        key={f.value}
                        type="button"
                        role="tab"
                        aria-selected={statusFilter === f.value}
                        className={`curr-chip ${
                          statusFilter === f.value ? "is-active" : ""
                        }`}
                        onClick={() => setStatusFilter(f.value)}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              {filteredCourses.length === 0 ? (
                <EmptyState
                  title="Không tìm thấy học phần phù hợp"
                  description="Thử xóa từ khóa tìm kiếm hoặc chọn lại kỳ học và trạng thái khác."
                  actionLabel="Đặt lại bộ lọc"
                  onAction={resetAll}
                />
              ) : (
                <CurriculumSemesterList
                  key={semesterFilter}
                  courses={filteredCourses}
                  allCourses={allCourses}
                  selectedSemester={semesterFilter}
                />
              )}
            </>
          )}
        </div>
      </main>
      <ScrollTopButton />
    </>
  );
}
