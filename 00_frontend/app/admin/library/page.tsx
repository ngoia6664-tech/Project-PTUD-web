"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { FolderKanban } from "lucide-react";
import AdminPageHead from "@/components/admin/AdminPageHead";
import { useDialogFocus } from "@/components/admin/AdminConfirm";
import QuerySync from "@/components/admin/QuerySync";
import BottomSheet from "@/components/ui/BottomSheet";
import KmaSelect from "@/components/ui/KmaSelect";
import { DataSkeleton, EmptyState, ErrorState } from "@/components/ui/DataStates";
import {
  getAdminDocuments,
  updateAdminDocumentStatus,
  type AdminDocument,
  type AdminDocumentCategory,
  type AdminDocumentStatus,
} from "@/lib/adminApi";

type StatusFilter = AdminDocumentStatus | "all";
type CategoryFilter = AdminDocumentCategory | "all";

const STATUS_LABEL: Record<AdminDocumentStatus, string> = {
  pending: "Chờ duyệt",
  approved: "Đã duyệt",
  rejected: "Đã từ chối",
};
const STATUS_BADGE: Record<AdminDocumentStatus, string> = {
  pending: "admin-badge--gold",
  approved: "admin-badge--jade",
  rejected: "admin-badge--blue",
};
const CATEGORY_LABEL: Record<AdminDocumentCategory, string> = {
  it: "Công nghệ thông tin",
  security: "An toàn thông tin",
  electronics: "Điện tử",
  general: "Đại cương",
  other: "Khác",
};
const CATEGORY_OPTIONS: { value: CategoryFilter; label: string }[] = [
  { value: "all", label: "Tất cả loại tài liệu" },
  ...Object.entries(CATEGORY_LABEL).map(([value, label]) => ({
    value: value as AdminDocumentCategory,
    label,
  })),
];
const STATUS_OPTIONS: StatusFilter[] = ["pending", "approved", "rejected", "all"];

export default function AdminLibraryPage() {
  const [documents, setDocuments] = useState<AdminDocument[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("pending");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [rejecting, setRejecting] = useState<AdminDocument | null>(null);
  const [busyIds, setBusyIds] = useState<Set<number>>(new Set());
  const [toast, setToast] = useState<string | null>(null);
  const activeRequest = useRef<AbortController | null>(null);
  const mutations = useRef(new Set<number>());

  const applyQuery = useCallback((params: URLSearchParams) => {
    const status = params.get("status");
    setStatusFilter(
      status === "approved" || status === "rejected" || status === "all" ? status : "pending",
    );
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const controller = new AbortController();
    activeRequest.current = controller;
    // Bắt đầu bất đồng bộ để trạng thái tải và kết quả cùng thuộc request này.
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const result = await getAdminDocuments({
          status: statusFilter === "all" ? undefined : statusFilter,
          category: category === "all" ? undefined : category,
          search,
        }, controller.signal);
        if (!controller.signal.aborted) setDocuments(result);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Không thể tải danh sách tài liệu.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [statusFilter, category, search, reload]);

  async function updateStatus(doc: AdminDocument, status: AdminDocumentStatus, reason?: string) {
    // Chặn cả hai lần bấm liên tiếp trước khi React kịp cập nhật nút disabled.
    if (mutations.current.has(doc.id)) return;
    mutations.current.add(doc.id);
    setBusyIds(new Set(mutations.current));
    try {
      const updated = await updateAdminDocumentStatus(doc.id, status, reason);
      // Không để GET đang chạy ghi đè phản hồi PATCH mới hơn.
      activeRequest.current?.abort();
      setDocuments((previous) => previous
        .map((item) => item.id === updated.id ? updated : item)
        .filter((item) => (statusFilter === "all" || item.status === statusFilter)
          && (category === "all" || item.category === category)));
      setRejecting((current) => current?.id === doc.id ? null : current);
      setToast(`Đã cập nhật tài liệu: ${updated.title}.`);
      // Tải lại theo bộ lọc hiện tại, kể cả khi người dùng đổi bộ lọc trong lúc PATCH.
      setReload((value) => value + 1);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Không thể cập nhật trạng thái tài liệu.");
    } finally {
      mutations.current.delete(doc.id);
      setBusyIds(new Set(mutations.current));
    }
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearch(searchInput.trim().slice(0, 150));
  }

  return (
    <div className="admin-stack">
      <QuerySync apply={applyQuery} />
      <AdminPageHead icon={FolderKanban} title="Thư viện" desc="Duyệt tài liệu sinh viên gửi, từ chối kèm lý do hoặc khôi phục về chờ duyệt." />
      {toast && <div className="admin-toast" role="status">{toast}</div>}

      <div className="admin-filters" role="group" aria-label="Lọc trạng thái tài liệu">
        {STATUS_OPTIONS.map((status) => (
          <button key={status} type="button" className="admin-btn admin-library-status"
            aria-pressed={statusFilter === status} onClick={() => setStatusFilter(status)}>
            {status === "all" ? "Tất cả" : STATUS_LABEL[status]}
          </button>
        ))}
      </div>
      <form className="admin-library-filters" onSubmit={submitSearch}>
        <div className="admin-field">
          <span className="admin-label">Loại tài liệu</span>
          <KmaSelect<CategoryFilter> ariaLabel="Loại tài liệu" value={category} onChange={setCategory} options={CATEGORY_OPTIONS} />
        </div>
        <label className="admin-field">
          <span className="admin-label">Tìm tài liệu</span>
          <input className="admin-input" type="search" maxLength={150} value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)} placeholder="Nhập từ khóa (tối đa 150 ký tự)" />
        </label>
        <button className="admin-btn" type="submit">Tìm</button>
      </form>

      {loading ? <DataSkeleton variant="table" count={5} /> : error ? (
        <ErrorState title="Không thể tải kho tài liệu" message={error} onRetry={() => setReload((value) => value + 1)} />
      ) : documents.length === 0 ? (
        <EmptyState title="Không có tài liệu phù hợp" description="Hãy thử đổi trạng thái, loại tài liệu hoặc từ khóa tìm kiếm." />
      ) : (
        <section className="admin-card admin-card--flush" aria-label="Danh sách tài liệu">
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Tài liệu</th><th>Loại</th><th>Người gửi</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
              <tbody>
                {documents.map((doc) => (
                  <tr key={doc.id} aria-busy={busyIds.has(doc.id)}>
                    <td className="admin-cell-main admin-library-content">
                      <strong className="admin-cell-title">{doc.title}</strong>
                      {doc.description && <p className="admin-subtext">{doc.description}</p>}
                      <span className="admin-subtext admin-block-note">Ngày gửi: {new Date(doc.created_at).toLocaleString("vi-VN")}</span>
                      {(doc.url.startsWith("https://") || doc.url.startsWith("http://")) && (
                        <a className="admin-btn admin-btn--sm" href={doc.url} target="_blank" rel="noopener noreferrer">Mở tài liệu</a>
                      )}
                    </td>
                    <td><span className="admin-badge admin-badge--blue">{CATEGORY_LABEL[doc.category]}</span></td>
                    <td data-label="Người gửi">ID {doc.user_id}</td>
                    <td className={doc.reject_reason ? "admin-cell-full admin-library-content" : undefined}>
                      <span className={`admin-badge ${STATUS_BADGE[doc.status]}`}>{STATUS_LABEL[doc.status]}</span>
                      {doc.reject_reason && <span className="admin-subtext admin-block-note">Lý do từ chối: {doc.reject_reason}</span>}
                    </td>
                    <td className="admin-cell-actions">
                      <div className="admin-actions">
                        {doc.status === "pending" ? <>
                          <button type="button" className="admin-btn admin-btn--jade admin-btn--sm" disabled={busyIds.has(doc.id)}
                            aria-label={`Duyệt: ${doc.title}`} onClick={() => void updateStatus(doc, "approved")}>Duyệt</button>
                          <button type="button" className="admin-btn admin-btn--sm" disabled={busyIds.has(doc.id)}
                            aria-label={`Từ chối: ${doc.title}`} onClick={() => setRejecting(doc)}>Từ chối</button>
                        </> : (
                          <button type="button" className="admin-btn admin-btn--sm" disabled={busyIds.has(doc.id)}
                            aria-label={`Khôi phục: ${doc.title}`} onClick={() => void updateStatus(doc, "pending")}>Khôi phục</button>
                        )}
                        {busyIds.has(doc.id) && <span role="status" className="admin-subtext">Đang xử lý...</span>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <BottomSheet open={rejecting !== null} title="Từ chối tài liệu" onClose={() => {
        if (rejecting && !busyIds.has(rejecting.id)) setRejecting(null);
      }}>
        {rejecting && <RejectForm key={rejecting.id} doc={rejecting} busy={busyIds.has(rejecting.id)}
          onCancel={() => setRejecting(null)} onSubmit={(reason) => void updateStatus(rejecting, "rejected", reason)} />}
      </BottomSheet>
    </div>
  );
}

function RejectForm({ doc, busy, onCancel, onSubmit }: {
  doc: AdminDocument;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (reason: string) => void;
}) {
  const formRef = useDialogFocus<HTMLFormElement>();
  const [reason, setReason] = useState("");
  const cleanReason = reason.trim();
  return (
    <form ref={formRef} className="admin-dialog-form" onSubmit={(event) => {
      event.preventDefault();
      if (!busy && cleanReason.length >= 1 && cleanReason.length <= 150) onSubmit(cleanReason);
    }}>
      <p className="admin-library-content">Từ chối &quot;{doc.title}&quot;. Có thể khôi phục về chờ duyệt sau.</p>
      <label className="admin-field">
        <span className="admin-label">Lý do từ chối * (1–150 ký tự)</span>
        <textarea className="admin-textarea" required minLength={1} maxLength={150} rows={3}
          value={reason} disabled={busy} onChange={(event) => setReason(event.target.value)} />
        <span className="admin-subtext">{reason.length}/150 ký tự</span>
      </label>
      <div className="admin-dialog-actions">
        <button type="button" className="admin-btn" disabled={busy} onClick={onCancel}>Hủy</button>
        <button type="submit" className="admin-btn admin-btn--primary" disabled={busy || !cleanReason}>
          {busy ? "Đang xử lý..." : "Từ chối"}
        </button>
      </div>
    </form>
  );
}
