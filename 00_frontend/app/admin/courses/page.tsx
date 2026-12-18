"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Search } from "lucide-react";
import AdminCourseManager from "@/components/admin/AdminCourseManager";
import AdminPageHead from "@/components/admin/AdminPageHead";
import KmaSelect from "@/components/ui/KmaSelect";
import KmaSegmentedTabs from "@/components/ui/KmaSegmentedTabs";
import { DataSkeleton, EmptyState, ErrorState } from "@/components/ui/DataStates";
import QuerySync from "@/components/admin/QuerySync";
import Pagination, { usePagination } from "@/components/ui/Pagination";
import {
  getAdminCurriculumCourses,
  getAdminGradeScale,
  type AdminCurriculumCourse,
  type AdminGradeScaleRow,
} from "@/lib/adminApi";
import { MAJORS, getCohortsOf, isValidCohort, majorOf } from "@/lib/cohorts";

type Tab = "courses" | "scale";

export default function AdminCoursesPage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("courses");
  const [reloadTick, setReloadTick] = useState(0);
  // Ngành/khóa đang chọn trong select (chưa bấm Hiển thị thì chưa tải gì).
  const [major, setMajor] = useState("");
  const [pick, setPick] = useState("");
  // Khóa đang xem = kết quả lần bấm Hiển thị, lưu trong URL (?cohort=CT9).
  const [shown, setShown] = useState("");
  const [fetchState, setFetchState] = useState<{
    key: string | null;
    courses: AdminCurriculumCourse[];
    error: string | null;
  }>({ key: null, courses: [], error: null });
  const [query, setQuery] = useState("");
  const [blockFilter, setBlockFilter] = useState("");

  // Liên kết /admin/grading vẫn mở đúng tab Thang điểm; ?cohort hợp lệ thì tự hiển thị lại.
  const applyQuery = useCallback((params: URLSearchParams) => {
    setTab(params.get("tab") === "scale" ? "scale" : "courses");
    const cohort = params.get("cohort") ?? "";
    if (isValidCohort(cohort)) {
      setShown(cohort);
      setPick(cohort);
      setMajor(majorOf(cohort));
    } else {
      setShown("");
    }
  }, []);

  const fetchKey = `${shown}#${reloadTick}`;
  useEffect(() => {
    if (tab !== "courses" || !shown) return;
    const controller = new AbortController();
    getAdminCurriculumCourses(shown, controller.signal)
      .then((courses) => {
        if (!controller.signal.aborted) setFetchState({ key: fetchKey, courses, error: null });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setFetchState({
          key: fetchKey,
          courses: [],
          error: error instanceof Error ? error.message : "Không thể tải chương trình đào tạo.",
        });
      });
    return () => controller.abort();
  }, [fetchKey, shown, tab]);

  function showCourses() {
    if (!pick) return;
    setQuery("");
    setBlockFilter("");
    setShown(pick);
    router.replace(`/admin/courses?cohort=${pick}`);
  }

  const { courses, error } = fetchState;
  const keyword = query.trim().toLowerCase();
  const blocks = [...new Set(courses.map((course) => course.block_name))].filter(Boolean).sort();
  const activeBlock = blocks.includes(blockFilter) ? blockFilter : "";
  const visibleCourses = courses.filter((course) =>
    (!activeBlock || course.block_name === activeBlock) &&
    `${course.course_code} ${course.course_name}`.toLowerCase().includes(keyword),
  );
  const { pageItems, page, totalPages, setPage } = usePagination(
    visibleCourses,
    20,
    JSON.stringify([query, activeBlock, shown]),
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
          <div className="admin-filters">
            <KmaSelect
              ariaLabel="Ngành"
              value={major}
              onChange={(value) => {
                setMajor(value);
                setPick(""); // đổi ngành thì bỏ khóa đã chọn
              }}
              options={MAJORS.map((item) => ({ value: item.code, label: `${item.code} - ${item.label}` }))}
            />
            <KmaSelect
              ariaLabel="Khóa"
              value={pick}
              onChange={setPick}
              options={getCohortsOf(major).map((cohort) => ({ value: cohort, label: cohort }))}
            />
            <button type="button" className="admin-btn admin-btn--primary admin-btn--tall" disabled={!pick} onClick={showCourses}>
              Hiển thị
            </button>
          </div>
          {!shown ? (
            <EmptyState title="Chọn ngành và khóa rồi bấm Hiển thị" description="Danh sách môn chỉ tải khi bạn chọn một khóa cụ thể." />
          ) : fetchState.key !== fetchKey ? (
            <DataSkeleton variant="table" count={5} />
          ) : error ? (
            <ErrorState title="Không thể tải dữ liệu học vụ" message={error} onRetry={() => setReloadTick((tick) => tick + 1)} />
          ) : courses.length === 0 ? (
            <EmptyState title={`Chưa sinh viên khóa ${shown} nào nhập chương trình`} description="Các môn học sẽ xuất hiện khi sinh viên của khóa này tự nhập chương trình đào tạo từ qldt." />
          ) : (
            <>
              <p className="admin-subtext">Chương trình khóa {shown} · {courses.length} môn</p>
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
                  value={activeBlock}
                  onChange={setBlockFilter}
                  options={[
                    { value: "", label: "Mọi khối kiến thức" },
                    ...blocks.map((block) => ({ value: block, label: block })),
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

/** Khoảng điểm học phần của từng mức: lấy cận trên từ mức kế trên (9.0 – 10, 8.5 – 8.9, ..., < 4.0). */
function scoreRange(rows: AdminGradeScaleRow[], index: number): string {
  const row = rows[index];
  const above = rows[index - 1];
  if (!above) return `${row.minScore.toFixed(1)} – 10`;
  if (row.minScore === 0) return `< ${above.minScore.toFixed(1)}`;
  return `${row.minScore.toFixed(1)} – ${(above.minScore - 0.1).toFixed(1)}`;
}

/** Thang điểm chỉ đọc, lấy từ backend (cùng bảng với phần tính GPA). Chỉ tải khi mở tab. */
function GradeScale() {
  const [reloadTick, setReloadTick] = useState(0);
  const [state, setState] = useState<{ key: number | null; rows: AdminGradeScaleRow[]; error: string | null }>({
    key: null,
    rows: [],
    error: null,
  });

  useEffect(() => {
    const controller = new AbortController();
    getAdminGradeScale(controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) setState({ key: reloadTick, rows, error: null });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          key: reloadTick,
          rows: [],
          error: error instanceof Error ? error.message : "Không thể tải thang điểm.",
        });
      });
    return () => controller.abort();
  }, [reloadTick]);

  if (state.key !== reloadTick) return <DataSkeleton variant="table" count={5} />;
  if (state.error) {
    return <ErrorState title="Không thể tải thang điểm" message={state.error} onRetry={() => setReloadTick((tick) => tick + 1)} />;
  }
  return (
    <div className="admin-stack">
      <p className="admin-subtext">Thang điểm đang dùng để tính GPA.</p>
      <section className="admin-card admin-card--flush">
        <div className="admin-table-wrap">
          <table className="admin-table admin-table--scale">
            <thead>
              <tr>
                <th>Điểm chữ</th>
                <th>Điểm học phần</th>
                <th>Điểm hệ 4</th>
              </tr>
            </thead>
            <tbody>
              {state.rows.map((row, index) => (
                <tr key={row.letter}>
                  <td className="admin-code-cell">{row.letter}</td>
                  <td className="admin-num" data-label="Điểm học phần">{scoreRange(state.rows, index)}</td>
                  <td className="admin-num" data-label="Điểm hệ 4">{row.points.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
