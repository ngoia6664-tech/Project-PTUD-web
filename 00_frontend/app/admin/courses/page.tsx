"use client";

import { useCallback, useState, type FormEvent } from "react";
import { BookOpen, Info, Plus, Search } from "lucide-react";
import AdminCourseManager from "@/components/admin/AdminCourseManager";
import AdminPageHead from "@/components/admin/AdminPageHead";
import AdminConfirm, { useDialogFocus } from "@/components/admin/AdminConfirm";
import BottomSheet from "@/components/ui/BottomSheet";
import KmaSelect from "@/components/ui/KmaSelect";
import KmaSegmentedTabs from "@/components/ui/KmaSegmentedTabs";
import {
  DataSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/ui/DataStates";
import { useDemoState } from "@/components/ui/useDemoState";
import QuerySync from "@/components/admin/QuerySync";
import {
  MOCK_ADMIN_COURSES_RESPONSE,
  MOCK_ADMIN_GRADING_RESPONSE,
  type AdminCourseItem,
} from "@/lib/mock/admin";

/**
 * Trang Học vụ (/admin/courses): tab Môn học (thêm/sửa/xóa mô phỏng) và tab Thang điểm (chỉ đọc).
 * /admin/grading chuyển hướng về đây với ?tab=scale.
 */

type Tab = "courses" | "scale";
type Major = AdminCourseItem["major"];

const MAJOR_OPTIONS: { value: Major; label: string }[] = [
  { value: "ATTT", label: "An toàn thông tin (ATTT)" },
  { value: "CNTT", label: "Công nghệ thông tin (CNTT)" },
  { value: "DTVT", label: "Điện tử – Viễn thông (ĐTVT)" },
];

export default function AdminCoursesPage() {
  const { demoMode, retryDemo } = useDemoState();
  const [tab, setTab] = useState<Tab>("courses");
  const [courses, setCourses] = useState<AdminCourseItem[]>(MOCK_ADMIN_COURSES_RESPONSE.data);
  const [query, setQuery] = useState("");
  const [majorFilter, setMajorFilter] = useState<"all" | Major>("all");
  const [editing, setEditing] = useState<AdminCourseItem | "new" | null>(null);
  const [deleting, setDeleting] = useState<AdminCourseItem | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Liên kết có query mở đúng tab/bộ lọc; bỏ query thì về mặc định
  const applyQuery = useCallback((params: URLSearchParams) => {
    setTab(params.get("tab") === "scale" ? "scale" : "courses");
  }, []);

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  }

  function handleSave(course: AdminCourseItem) {
    const exists = courses.some((c) => c.id === course.id);
    setCourses((prev) => (exists ? prev.map((c) => (c.id === course.id ? course : c)) : [...prev, course]));
    showToast(`Đã cập nhật bản mẫu: ${exists ? "sửa" : "thêm"} học phần ${course.code}.`);
    if (demoMode === "empty") retryDemo();
    setEditing(null);
  }

  function handleDelete() {
    if (!deleting) return;
    setCourses((prev) => prev.filter((c) => c.id !== deleting.id));
    showToast(`Đã cập nhật bản mẫu: xóa học phần ${deleting.code}.`);
    setDeleting(null);
  }

  const keyword = query.trim().toLowerCase();
  const visibleCourses = courses.filter(
    (c) =>
      (majorFilter === "all" || c.major === majorFilter) &&
      (!keyword || `${c.code} ${c.name}`.toLowerCase().includes(keyword)),
  );

  return (
    <div className="admin-stack">
      <QuerySync apply={applyQuery} />
      <AdminPageHead icon={BookOpen} title="Học vụ" desc="Môn học trong chương trình đào tạo và thang điểm quy đổi đang dùng.">
        {tab === "courses" && (
          <button type="button" className="admin-btn admin-btn--primary" onClick={() => setEditing("new")}>
            <Plus size={16} aria-hidden="true" />
            Thêm môn
          </button>
        )}
      </AdminPageHead>

      <KmaSegmentedTabs
        ariaLabel="Mục học vụ"
        value={tab}
        onChange={setTab}
        options={[
          { value: "courses", label: "Môn học" },
          { value: "scale", label: "Thang điểm" },
        ]}
      />

      {toast && (
        <div className="admin-toast" role="status">
          {toast}
        </div>
      )}

      {demoMode === "loading" ? (
        <DataSkeleton variant="table" count={5} />
      ) : demoMode === "error" ? (
        <ErrorState
          title="Không thể tải dữ liệu học vụ"
          message="Đã có lỗi khi tải chương trình đào tạo. Vui lòng thử lại."
          onRetry={retryDemo}
        />
      ) : demoMode === "empty" ? (
        <EmptyState
          title="Chưa có học phần nào"
          description="Bấm Thêm môn để tạo học phần đầu tiên, hoặc tải lại danh mục mẫu."
          actionLabel="Tải lại danh mục"
          onAction={retryDemo}
        />
      ) : tab === "courses" ? (
        <>
          <div className="admin-filters">
            <div className="admin-search-wrap">
              <Search size={16} className="admin-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="admin-input admin-search-input"
                placeholder="Tìm theo mã hoặc tên môn..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Tìm môn học"
              />
            </div>
            <KmaSelect
              ariaLabel="Lọc theo ngành"
              value={majorFilter}
              onChange={setMajorFilter}
              options={[
                { value: "all", label: "Mọi ngành" },
                { value: "ATTT", label: "ATTT" },
                { value: "CNTT", label: "CNTT" },
                { value: "DTVT", label: "ĐTVT" },
              ]}
            />
            <span className="admin-count" aria-live="polite">
              {visibleCourses.length} / {courses.length} môn
            </span>
          </div>
          <AdminCourseManager courses={visibleCourses} onEdit={setEditing} onDelete={setDeleting} />
        </>
      ) : (
        <GradeScale />
      )}

      <BottomSheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "Thêm môn học" : "Sửa môn học"}
      >
        {editing !== null && (
          <CourseEditor initial={editing === "new" ? null : editing} onSave={handleSave} onCancel={() => setEditing(null)} />
        )}
      </BottomSheet>

      <AdminConfirm
        open={deleting !== null}
        title="Xóa môn học?"
        message={
          <p>
            {deleting?.code} · {deleting?.name} sẽ bị xóa khỏi chương trình mẫu.
          </p>
        }
        confirmLabel="Xóa môn"
        onConfirm={handleDelete}
        onClose={() => setDeleting(null)}
      />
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

function CourseEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: AdminCourseItem | null;
  onSave: (course: AdminCourseItem) => void;
  onCancel: () => void;
}) {
  const [semester, setSemester] = useState(String(initial?.semester ?? 4));
  const [major, setMajor] = useState<Major>(initial?.major ?? "ATTT");
  const [category, setCategory] = useState<AdminCourseItem["category"]>(initial?.category ?? "bat-buoc");
  const formRef = useDialogFocus<HTMLFormElement>();

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const code = String(data.get("code") ?? "").trim().toUpperCase();
    const name = String(data.get("name") ?? "").trim();
    if (!code || !name) return;
    onSave({
      id: initial?.id ?? `ac_${Date.now()}`,
      code,
      name,
      credits: Math.max(1, Number(data.get("credits")) || 1),
      semester: Number(semester),
      major,
      category,
    });
  }

  return (
    <form ref={formRef} className="admin-dialog-form" onSubmit={handleSubmit}>
      <div className="admin-form-grid">
        <label className="admin-field">
          <span className="admin-label">Mã môn *</span>
          <input name="code" className="admin-input" required placeholder="VD: AT501" defaultValue={initial?.code} />
        </label>
        <label className="admin-field">
          <span className="admin-label">Số tín chỉ *</span>
          <input
            name="credits"
            type="number"
            min={1}
            max={12}
            className="admin-input admin-num"
            required
            defaultValue={initial?.credits ?? 3}
          />
        </label>
      </div>
      <label className="admin-field">
        <span className="admin-label">Tên môn học *</span>
        <input name="name" className="admin-input" required placeholder="VD: Điều tra số" defaultValue={initial?.name} />
      </label>
      <div className="admin-form-grid">
        <div className="admin-field">
          <span className="admin-label">Học kỳ</span>
          <KmaSelect
            ariaLabel="Học kỳ"
            value={semester}
            onChange={setSemester}
            options={["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((s) => ({ value: s, label: `Học kỳ ${s}` }))}
          />
        </div>
        <div className="admin-field">
          <span className="admin-label">Phân loại</span>
          <KmaSelect
            ariaLabel="Phân loại học phần"
            value={category}
            onChange={setCategory}
            options={[
              { value: "bat-buoc", label: "Bắt buộc" },
              { value: "tu-chon", label: "Tự chọn" },
            ]}
          />
        </div>
      </div>
      <div className="admin-field">
        <span className="admin-label">Ngành</span>
        <KmaSelect ariaLabel="Ngành đào tạo" value={major} onChange={setMajor} options={MAJOR_OPTIONS} />
      </div>
      <div className="admin-dialog-actions">
        <button type="button" className="admin-btn" onClick={onCancel}>
          Hủy
        </button>
        <button type="submit" className="admin-btn admin-btn--primary">
          {initial ? "Lưu thay đổi" : "Thêm môn"}
        </button>
      </div>
    </form>
  );
}
