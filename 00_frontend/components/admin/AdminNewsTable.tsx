"use client";

import { Eye, EyeOff } from "lucide-react";
import { NEWS_CATEGORY_LABELS } from "@/lib/mock/dashboard";
import type { AdminNews } from "@/lib/adminApi";

interface AdminNewsTableProps {
  items: AdminNews[];
  busyIds: Set<number>;
  onToggleVisible: (item: AdminNews) => void;
}

const CATEGORY_BADGE: Record<AdminNews["category"], string> = {
  "hoc-vu": "admin-badge--blue",
  "hoc-bong": "admin-badge--jade",
  "su-kien": "admin-badge--gold",
  "thong-bao": "admin-badge--crimson-soft",
};

export default function AdminNewsTable({ items, busyIds, onToggleVisible }: AdminNewsTableProps) {
  return (
    <section className="admin-card admin-card--flush">
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Tiêu đề</th>
              <th>Loại</th>
              <th>Ngày</th>
              <th>Nguồn</th>
              <th className="admin-th-actions">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td className="admin-cell-main">
                  <strong className="admin-cell-title">{item.title}</strong>
                </td>
                <td>
                  <span className={`admin-badge ${CATEGORY_BADGE[item.category]}`}>
                    {NEWS_CATEGORY_LABELS[item.category]}
                  </span>
                </td>
                <td className="admin-num admin-nowrap" data-label="Ngày">
                  {new Date(item.published_at ?? item.fetched_at).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
                </td>
                <td data-label="Nguồn">
                  <span className="admin-subtext">{item.source_name ?? "Nhập tay"}</span>
                  {item.source_url?.startsWith("https://") && (
                    <a href={item.source_url} target="_blank" rel="noopener noreferrer" className="admin-subtext">Bài gốc</a>
                  )}
                </td>
                <td className="admin-cell-actions">
                  <button
                    type="button"
                    className={`admin-btn admin-btn--sm ${item.is_visible ? "admin-btn--jade" : ""}`}
                    onClick={() => onToggleVisible(item)}
                    disabled={busyIds.has(item.id)}
                    aria-busy={busyIds.has(item.id)}
                    aria-label={`${item.is_visible ? "Ẩn" : "Hiện"}: ${item.title}`}
                  >
                    {item.is_visible ? <Eye size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />}
                    {item.is_visible ? "Ẩn" : "Hiện"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
