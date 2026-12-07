"use client";

import { useCallback, useState, type FormEvent } from "react";
import { FolderKanban, Upload } from "lucide-react";
import AdminLibraryManager, { type LibraryStatusFilter } from "@/components/admin/AdminLibraryManager";
import AdminPageHead from "@/components/admin/AdminPageHead";
import AdminConfirm, { useDialogFocus } from "@/components/admin/AdminConfirm";
import BottomSheet from "@/components/ui/BottomSheet";
import KmaSelect from "@/components/ui/KmaSelect";
import {
  DataSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/ui/DataStates";
import { useDemoState } from "@/components/ui/useDemoState";
import QuerySync from "@/components/admin/QuerySync";
import {
  MOCK_ADMIN_LIBRARY_RESPONSE,
  type AdminDocumentItem,
} from "@/lib/mock/admin";

/**
 * Trang Thư viện (/admin/library): duyệt, từ chối có lý do, khôi phục, xóa và tải lên (mô phỏng).
 * ?status=pending mở sẵn hàng chờ duyệt; ?demo= cho trạng thái dữ liệu.
 */

type FileType = AdminDocumentItem["fileType"];
type Pending = { type: "reject" | "delete"; doc: AdminDocumentItem } | null;

const FILE_TYPE_OPTIONS: { value: FileType; label: string }[] = [
  { value: "PDF", label: "PDF" },
  { value: "SLIDE", label: "Slide" },
  { value: "DOC", label: "DOC" },
  { value: "DE-THI", label: "Đề thi" },
];

export default function AdminLibraryPage() {
  const { demoMode, retryDemo } = useDemoState();
  const [documents, setDocuments] = useState<AdminDocumentItem[]>(MOCK_ADMIN_LIBRARY_RESPONSE.data);
  const [statusFilter, setStatusFilter] = useState<LibraryStatusFilter>("all");
  const [pending, setPending] = useState<Pending>(null);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Liên kết có query mở đúng tab/bộ lọc; bỏ query thì về mặc định
  const applyQuery = useCallback((params: URLSearchParams) => {
    const s = params.get("status");
    setStatusFilter(s === "pending" || s === "approved" || s === "rejected" ? s : "all");
  }, []);

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  }

  function patchDoc(id: string, patch: Partial<AdminDocumentItem>) {
    setDocuments((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  }

  function handleConfirm(reason: string) {
    if (!pending) return;
    const { type, doc } = pending;
    if (type === "reject") {
      patchDoc(doc.id, { status: "rejected", rejectReason: reason });
      showToast(`Đã cập nhật bản mẫu: từ chối "${doc.title}".`);
    } else {
      setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
      showToast(`Đã cập nhật bản mẫu: xóa "${doc.title}".`);
    }
    setPending(null);
  }

  function handleUpload(title: string, courseCode: string, fileType: FileType) {
    setDocuments((prev) => [
      {
        id: `adoc_${Date.now()}`,
        title,
        courseCode,
        courseName: courseCode,
        fileType,
        fileSize: "1,5 MB",
        uploadedBy: "Quản trị viên KMA",
        uploadedAt: new Date().toISOString().slice(0, 10),
        status: "approved",
      },
      ...prev,
    ]);
    setUploading(false);
    showToast(`Đã cập nhật bản mẫu: thêm "${title}".`);
    if (demoMode === "empty") retryDemo();
  }

  return (
    <div className="admin-stack">
      <QuerySync apply={applyQuery} />
      <AdminPageHead icon={FolderKanban} title="Thư viện" desc="Duyệt tài liệu sinh viên gửi, từ chối kèm lý do hoặc tải lên tài liệu chính thức.">
        <button type="button" className="admin-btn admin-btn--primary" onClick={() => setUploading(true)}>
          <Upload size={16} aria-hidden="true" />
          Tải lên tài liệu
        </button>
      </AdminPageHead>

      {toast && (
        <div className="admin-toast" role="status">
          {toast}
        </div>
      )}

      {demoMode === "loading" ? (
        <DataSkeleton variant="table" count={5} />
      ) : demoMode === "error" ? (
        <ErrorState
          title="Không thể tải kho tài liệu"
          message="Không kết nối được kho tài liệu. Vui lòng thử lại."
          onRetry={retryDemo}
        />
      ) : demoMode === "empty" ? (
        <EmptyState
          title="Thư viện chưa có tài liệu nào"
          description="Tải lên tài liệu chính thức hoặc chờ sinh viên gửi bài."
          actionLabel="Tải lại tài liệu mẫu"
          onAction={retryDemo}
        />
      ) : (
        <AdminLibraryManager
          documents={documents}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          onApprove={(doc) => {
            patchDoc(doc.id, { status: "approved" });
            showToast(`Đã cập nhật bản mẫu: duyệt "${doc.title}".`);
          }}
          onReject={(doc) => setPending({ type: "reject", doc })}
          onRestore={(doc) => {
            patchDoc(doc.id, { status: "pending", rejectReason: undefined });
            showToast(`Đã cập nhật bản mẫu: đưa "${doc.title}" về chờ duyệt.`);
          }}
          onDelete={(doc) => setPending({ type: "delete", doc })}
        />
      )}

      <AdminConfirm
        open={pending !== null}
        title={pending?.type === "reject" ? "Từ chối tài liệu?" : "Xóa tài liệu?"}
        message={
          pending?.type === "reject" ? (
            <p>
              &quot;{pending.doc.title}&quot; ({pending.doc.uploadedBy}) chuyển sang Bị từ chối, lý do lưu kèm tài
              liệu. Có thể khôi phục về chờ duyệt sau.
            </p>
          ) : (
            <p>&quot;{pending?.doc.title}&quot; sẽ bị xóa khỏi danh sách mẫu.</p>
          )
        }
        reasonLabel={pending?.type === "reject" ? "Lý do từ chối" : undefined}
        confirmLabel={pending?.type === "reject" ? "Từ chối" : "Xóa tài liệu"}
        onConfirm={handleConfirm}
        onClose={() => setPending(null)}
      />

      <BottomSheet open={uploading} onClose={() => setUploading(false)} title="Tải lên tài liệu">
        {uploading && <UploadForm onSubmit={handleUpload} onCancel={() => setUploading(false)} />}
      </BottomSheet>
    </div>
  );
}

function UploadForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (title: string, courseCode: string, fileType: FileType) => void;
  onCancel: () => void;
}) {
  const [fileType, setFileType] = useState<FileType>("PDF");
  const formRef = useDialogFocus<HTMLFormElement>();

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const title = String(data.get("title") ?? "").trim();
    const courseCode = String(data.get("courseCode") ?? "").trim().toUpperCase();
    if (!title || !courseCode) return;
    onSubmit(title, courseCode, fileType);
  }

  return (
    <form ref={formRef} className="admin-dialog-form" onSubmit={handleSubmit}>
      <label className="admin-field">
        <span className="admin-label">Tiêu đề tài liệu *</span>
        <input name="title" className="admin-input" required placeholder="VD: Đề cương ôn tập Mật mã học 2026" />
      </label>
      <div className="admin-form-grid">
        <label className="admin-field">
          <span className="admin-label">Mã học phần *</span>
          <input name="courseCode" className="admin-input" required defaultValue="AT1804" />
        </label>
        <div className="admin-field">
          <span className="admin-label">Loại tài liệu</span>
          <KmaSelect ariaLabel="Loại tài liệu" value={fileType} onChange={setFileType} options={FILE_TYPE_OPTIONS} />
        </div>
      </div>
      <label className="admin-field">
        <span className="admin-label">Chọn tệp (chỉ mô phỏng, không gửi đi)</span>
        <input type="file" className="admin-input" />
      </label>
      <div className="admin-dialog-actions">
        <button type="button" className="admin-btn" onClick={onCancel}>
          Hủy
        </button>
        <button type="submit" className="admin-btn admin-btn--primary">
          Thêm tài liệu
        </button>
      </div>
    </form>
  );
}
