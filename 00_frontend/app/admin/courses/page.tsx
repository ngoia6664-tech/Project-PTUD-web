"use client";

import { useCallback, useEffect, useState } from "react";
import { BookOpen, Info, Search } from "lucide-react";
import AdminCourseManager from "@/components/admin/AdminCourseManager";
import AdminPageHead from "@/components/admin/AdminPageHead";
import KmaSelect from "@/components/ui/KmaSelect";
import KmaSegmentedTabs from "@/components/ui/KmaSegmentedTabs";
import { DataSkeleton, EmptyState, ErrorState } from "@/components/ui/DataStates";
import QuerySync from "@/components/admin/QuerySync";
import Pagination, { usePagination } from "@/components/ui/Pagination";
import { getAdminCurriculumCourses, type AdminCurriculumCourse } from "@/lib/adminApi";
import { MOCK_ADMIN_GRADING_RESPONSE } from "@/lib/mock/admin";

type Tab = "courses" | "scale";
const NO_COHORT = "__none"; // giá trị lọc cho các dòng chưa có khóa

export default function AdminCoursesPage() {
  const [tab, setTab] = useState<Tab>("courses");
  const [reloadTick, setReloadTick] = useState(0);
  const [fetchState, setFetchState] = useState<{
    key: number | null;
    courses: AdminCurriculumCourse[];
    error: string | null;
  }>({ key: null, courses: [], error: null });
  const [query, setQuery] = useState("");
  const [blockFilter, setBlockFilter] = useState("");
  const [cohortFilter, setCohortFilter] = useState("");

  // Liên kết /admin/grading vẫn mở đúng tab Thang điểm.
  const applyQuery = useCallback((params: URLSearchParams) => {
    setTab(params.get("tab") === "scale" ? "scale" : "courses");
  }, []);

  useEffect(() => {
    if (tab !== "courses") return;
    const controller = new AbortController();
    getAdminCurriculumCourses(controller.signal)
      .then((courses) => {
        if (!controller.signal.aborted) setFetchState({ key: reloadTick, courses, error: null });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setFetchState({
          key: reloadTick,
          courses: [],
          error: error instanceof Error ? error.message : "Không thể tải chương trình đào tạo.",
        });
      });
    return () => controller.abort();
  }, [reloadTick, tab]);

  const { courses, error } = fetchState;
  const keyword = query.trim().toLowerCase();
  const blocks = [...new Set(courses.map((course) => course.block_name))].sort();
  const cohorts = [...new Set(courses.map((course) => course.cohort).filter((c): c is string => !!c))].sort();
  const hasUnknownCohort = courses.some((course) => !course.cohort);
  const visibleCourses = courses.filter((course) =>
    (!blockFilter || course.block_name === blockFilter) &&
    (!cohortFilter || (cohortFilter === NO_COHORT ? !course.cohort : course.cohort === cohortFilter)) &&
    `${course.course_code} ${course.course_name}`.toLowerCase().includes(keyword),
  );
  const { pageItems, page, totalPages, setPage } = usePagination(
    visibleCourses,
    20,
    JSON.stringify([query, blockFilter, cohortFilter]),
  );

  return (
    <div className="admin-stack">
      <QuerySync apply={applyQuery} />
      <AdminPageHead icon={BookOpen} title="Học vụ" desc="Môn học trong chương trình đào tạo và thang điểm quy đổi đang dùng." />
      <KmaSegmentedTabs
        ariaLabel="Mục học vụ"
        value={tab}
        onChange={setTab}
        options={[
          { value: "courses", label: "Môn học" },
          { value: "scale", label: "Thang điểm" },
        ]}
      />
      {tab === "scale" ? <GradeScale /> : (
        <>
          <p className="admin-subtext">Danh sách gộp theo khóa (ví dụ CT9, AT21) từ chương trình đào tạo sinh viên tự nhập.</p>
          {fetchState.key !== reloadTick ? (
            <DataSkeleton variant="table" count={5} />
          ) : error ? (
            <ErrorState title="Không thể tải dữ liệu học vụ" message={error} onRetry={() => setReloadTick((tick) => tick + 1)} />
          ) : courses.length === 0 ? (
            <EmptyState title="Chưa có sinh viên nào nhập chương trình đào tạo" description="Các môn học sẽ xuất hiện khi sinh viên tự nhập chương trình đào tạo từ qldt." />
          ) : (
            <>
              <div className="admin-filters">
                <div className="admin-search-wrap">
                  <Search size={16} className="admin-search-icon" aria-hidden="true" />
                  <input
                    type="search"
                    className="admin-input admin-search-input"
                    placeholder="Tìm theo mã hoặc tên môn..."
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    aria-label="Tìm môn học"
                  />
                </div>
                <KmaSelect
                  ariaLabel="Lọc theo khối kiến thức"
                  value={blockFilter}
                  onChange={setBlockFilter}
                  options={[
                    { value: "", label: "Mọi khối kiến thức" },
                    ...blocks.filter(Boolean).map((block) => ({ value: block, label: block })),
                  ]}
                />
                <KmaSelect
                  ariaLabel="Lọc theo khóa"
                  value={cohortFilter}
                  onChange={setCohortFilter}
                  options={[
                    { value: "", label: "Mọi khóa" },
                    ...cohorts.map((cohort) => ({ value: cohort, label: cohort })),
                    ...(hasUnknownCohort ? [{ value: NO_COHORT, label: "Chưa rõ" }] : []),
                  ]}
                />
                <span className="admin-count" aria-live="polite">{visibleCourses.length} / {courses.length} môn</span>
              </div>
              <AdminCourseManager courses={pageItems} />
              <Pagination page={page} totalPages={totalPages} onChange={setPage} label="Phân trang môn học" />
            </>
          )}
        </>
      )}
    </div>
  );
}

/** Thang điểm chỉ đọc: cùng số với hàm quy đổi viết cứng ở backend. */
function GradeScale() {
  const rules = MOCK_ADMIN_GRADING_RESPONSE.data;
  return (
    <div className="admin-stack">
      <div className="admin-note-banner">
        <Info size={18} style={{ flex: "none", marginTop: 2 }} aria-hidden="true" />
        <span>
          <strong>Chỉ đọc.</strong> Thang điểm đang được viết cứng ở backend (
          <code>01_backend/src/utils/tachBangDiem.ts</code>); muốn đổi cách tính GPA phải sửa ở đó.
        </span>
      </div>
      <section className="admin-card admin-card--flush">
        <div className="admin-table-wrap">
          <table className="admin-table admin-table--scale">
            <thead>
              <tr>
                <th>Điểm chữ</th>
                <th>Thang 10</th>
                <th>Thang 4</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.id}>
                  <td className="admin-code-cell">{r.letter}</td>
                  <td className="admin-num" data-label="Thang 10">
                    {r.letter === "F" ? `dưới ${(r.maxScore10 + 0.1).toFixed(1)}` : `${r.minScore10.toFixed(1)} – ${r.maxScore10.toFixed(1)}`}
                  </td>
                  <td className="admin-num" data-label="Thang 4">
                    {r.score4.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
