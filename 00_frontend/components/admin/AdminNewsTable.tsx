"use client";

import { Eye, EyeOff, Pencil, Pin, Trash2 } from "lucide-react";
import { NEWS_CATEGORY_LABELS } from "@/lib/mock/dashboard";
import type { AdminNewsItem } from "@/lib/mock/admin";

/**
 * Bảng bài viết (/admin/news, tab Bài viết): tiêu đề, loại, ngày, hiện/ẩn, ghim và sửa/xóa.
 * Ẩn/ghim chỉ là mô phỏng: bảng news ở backend chưa có hai cột này.
 */

interface AdminNewsTableProps {
  items: AdminNewsItem[];
  onToggleVisible: (id: string) => void;
  onTogglePinned: (id: string) => void;
  onEdit: (item: AdminNewsItem) => void;
  onDelete: (item: AdminNewsItem) => void;
}

const CATEGORY_BADGE: Record<AdminNewsItem["category"], string> = {
  "hoc-vu": "admin-badge--blue",
  "hoc-bong": "admin-badge--jade",
  "su-kien": "admin-badge--gold",
  "thong-bao": "admin-badge--crimson-soft",
};

export default function AdminNewsTable({
  items,
  onToggleVisible,
  onTogglePinned,
  onEdit,
  onDelete,
}: AdminNewsTableProps) {
  return (
    <section className="admin-card admin-card--flush">
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Tiêu đề</th>
              <th>Loại</th>
              <th>Ngày</th>
              <th>Hiện</th>
              <th>Ghim</th>
              <th className="admin-th-actions">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="admin-empty-cell">
                  Không có bài viết khớp bộ lọc.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id}>
                  <td className="admin-cell-main">
                    <strong className="admin-cell-title">{item.title}</strong>
                    {item.summary && <span className="admin-subtext">{item.summary}</span>}
                    <span className="admin-subtext">Nguồn: {item.sourceName}</span>
                  </td>
                  <td>
                    <span className={`admin-badge ${CATEGORY_BADGE[item.category]}`}>
                      {NEWS_CATEGORY_LABELS[item.category]}
                    </span>
                  </td>
                  <td className="admin-num admin-nowrap" data-label="Ngày">
                    {new Date(item.fetchedAt).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
                  </td>
                  <td>
                    <button
                      type="button"
                      className={`admin-btn admin-btn--sm ${item.isVisible ? "admin-btn--jade" : ""}`}
                      onClick={() => onToggleVisible(item.id)}
                    >
                      {item.isVisible ? <Eye size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />}
                      {item.isVisible ? "Đang hiện" : "Đang ẩn"}
                    </button>
                  </td>
                  <td>
                    <button
                      type="button"
                      className={`admin-btn admin-btn--sm ${item.isPinned ? "admin-btn--gold" : ""}`}
                      onClick={() => onTogglePinned(item.id)}
                    >
                      <Pin size={14} aria-hidden="true" />
                      {item.isPinned ? "Đã ghim" : "Ghim"}
                    </button>
                  </td>
                  <td className="admin-cell-actions">
                    <div className="admin-actions">
                      <button type="button" className="admin-btn admin-btn--sm" onClick={() => onEdit(item)} aria-label={`Sửa: ${item.title}`}>
                        <Pencil size={13} aria-hidden="true" />
                        Sửa
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn--danger admin-btn--sm"
                        onClick={() => onDelete(item)}
                        aria-label={`Xóa: ${item.title}`}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                        Xóa
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
