"use client";

import { CheckCircle2, RotateCcw, Trash2, XCircle } from "lucide-react";
import KmaSegmentedTabs from "@/components/ui/KmaSegmentedTabs";
import type { AdminDocumentItem } from "@/lib/mock/admin";

/**
 * Bảng kiểm duyệt thư viện (/admin/library): lọc trạng thái, Duyệt / Từ chối (có lý do) / Khôi phục / Xóa.
 * Tài liệu chờ duyệt không có nút Xóa: muốn bỏ thì Từ chối để người gửi biết lý do.
 */

export type LibraryStatusFilter = "all" | AdminDocumentItem["status"];

interface AdminLibraryManagerProps {
  documents: AdminDocumentItem[];
  statusFilter: LibraryStatusFilter;
  onStatusFilterChange: (value: LibraryStatusFilter) => void;
  onApprove: (doc: AdminDocumentItem) => void;
  onReject: (doc: AdminDocumentItem) => void;
  onRestore: (doc: AdminDocumentItem) => void;
  onDelete: (doc: AdminDocumentItem) => void;
}

const STATUS_LABEL: Record<AdminDocumentItem["status"], string> = {
  pending: "Chờ duyệt",
  approved: "Đã duyệt",
  rejected: "Bị từ chối",
};

const STATUS_BADGE: Record<AdminDocumentItem["status"], string> = {
  pending: "admin-badge--gold",
  approved: "admin-badge--jade",
  rejected: "admin-badge--crimson-soft",
};

export default function AdminLibraryManager({
  documents,
  statusFilter,
  onStatusFilterChange,
  onApprove,
  onReject,
  onRestore,
  onDelete,
}: AdminLibraryManagerProps) {
  const countOf = (s: AdminDocumentItem["status"]) => documents.filter((d) => d.status === s).length;
  const filtered = statusFilter === "all" ? documents : documents.filter((d) => d.status === statusFilter);

  return (
    <>
      <div className="admin-filters">
        <KmaSegmentedTabs
          ariaLabel="Lọc trạng thái tài liệu"
          value={statusFilter}
          onChange={onStatusFilterChange}
          options={[
            { value: "all", label: `Tất cả (${documents.length})` },
            { value: "pending", label: `Chờ duyệt (${countOf("pending")})` },
            { value: "approved", label: `Đã duyệt (${countOf("approved")})` },
            { value: "rejected", label: `Bị từ chối (${countOf("rejected")})` },
          ]}
        />
        <span className="admin-count" aria-live="polite">
          {filtered.length} / {documents.length} tài liệu
        </span>
      </div>

      <section className="admin-card admin-card--flush">
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Tài liệu</th>
                <th>Môn</th>
                <th>Loại · Dung lượng</th>
                <th>Người gửi</th>
                <th>Trạng thái</th>
                <th className="admin-th-actions">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="admin-empty-cell">
                    Không có tài liệu ở trạng thái này.
                  </td>
                </tr>
              ) : (
                filtered.map((doc) => (
                  <tr key={doc.id}>
                    <td className="admin-cell-main">
                      <strong className="admin-cell-title">{doc.title}</strong>
                      <span className="admin-num admin-subtext">Ngày gửi: {doc.uploadedAt}</span>
                    </td>
                    <td>
                      <span className="admin-badge admin-badge--blue">{doc.courseCode}</span>
                    </td>
                    <td className="admin-num admin-nowrap">
                      {doc.fileType} · {doc.fileSize}
                    </td>
                    <td data-label="Người gửi">{doc.uploadedBy}</td>
                    <td className={doc.rejectReason ? "admin-cell-full" : undefined}>
                      <span className={`admin-badge ${STATUS_BADGE[doc.status]}`}>{STATUS_LABEL[doc.status]}</span>
                      {doc.status === "rejected" && doc.rejectReason && (
                        <span className="admin-subtext admin-block-note">Lý do: {doc.rejectReason}</span>
                      )}
                    </td>
                    <td className="admin-cell-actions">
                      <div className="admin-actions">
                        {doc.status === "pending" && (
                          <>
                            <button
                              type="button"
                              className="admin-btn admin-btn--jade admin-btn--sm"
                              onClick={() => onApprove(doc)}
                              aria-label={`Duyệt: ${doc.title}`}
                            >
                              <CheckCircle2 size={13} aria-hidden="true" />
                              Duyệt
                            </button>
                            <button
                              type="button"
                              className="admin-btn admin-btn--sm"
                              onClick={() => onReject(doc)}
                              aria-label={`Từ chối: ${doc.title}`}
                            >
                              <XCircle size={13} aria-hidden="true" />
                              Từ chối
                            </button>
                          </>
                        )}
                        {doc.status === "rejected" && (
                          <button
                            type="button"
                            className="admin-btn admin-btn--sm"
                            onClick={() => onRestore(doc)}
                            aria-label={`Khôi phục: ${doc.title}`}
                          >
                            <RotateCcw size={13} aria-hidden="true" />
                            Khôi phục
                          </button>
                        )}
                        {doc.status !== "pending" && (
                          <button
                            type="button"
                            className="admin-btn admin-btn--danger admin-btn--sm"
                            onClick={() => onDelete(doc)}
                            aria-label={`Xóa: ${doc.title}`}
                          >
                            <Trash2 size={13} aria-hidden="true" />
                            Xóa
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
