"use client";

import {
  CheckCircle2,
  Lock,
  RotateCcw,
  Trash2,
  Unlock,
} from "lucide-react";
import type { AdminUser, AdminUserStatus } from "@/lib/adminApi";

/**
 * Bảng người dùng (/admin/users): dữ liệu thật từ GET /api/admin/users.
 * Hiển thị ID, họ tên / email, ngày tạo, vai trò, trạng thái và nút thao tác theo trạng thái.
 * Tài khoản role=admin không có nút thao tác.
 */

interface AdminUsersTableProps {
  users: AdminUser[];
  busyUserIds: ReadonlySet<number>;
  onApprove: (user: AdminUser) => void;
  onReject: (user: AdminUser) => void;
  onLock: (user: AdminUser) => void;
  onUnlock: (user: AdminUser) => void;
  onRevoke: (user: AdminUser) => void;
}

const STATUS_LABEL: Record<AdminUserStatus, string> = {
  pending: "Chờ duyệt",
  active: "Hoạt động",
  locked: "Bị khóa",
};

const STATUS_BADGE_CLASS: Record<AdminUserStatus, string> = {
  pending: "admin-badge--gold",
  active: "admin-badge--jade",
  locked: "admin-badge--crimson-soft",
};

function formatCreatedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export default function AdminUsersTable({
  users,
  busyUserIds,
  onApprove,
  onReject,
  onLock,
  onUnlock,
  onRevoke,
}: AdminUsersTableProps) {
  return (
    <section className="admin-card admin-card--flush">
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Họ và tên / Email</th>
              <th>Ngày tạo</th>
              <th>Vai trò</th>
              <th>Trạng thái</th>
              <th className="admin-th-actions">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => {
              const isAdmin = user.role === "admin";
              const isBusy = busyUserIds.has(user.id);
              const statusLabel = STATUS_LABEL[user.status] ?? user.status;
              const statusBadge =
                STATUS_BADGE_CLASS[user.status] ?? "admin-badge--gold";

              return (
                <tr key={user.id}>
                  <td className="admin-num admin-code-cell">#{user.id}</td>
                  <td className="admin-cell-main">
                    <strong className="admin-cell-title">{user.full_name}</strong>
                    <span className="admin-subtext">{user.email}</span>
                  </td>
                  <td className="admin-num admin-nowrap" data-label="Ngày tạo">
                    {formatCreatedAt(user.created_at)}
                  </td>
                  <td>
                    <span
                      className={`admin-badge ${
                        isAdmin ? "admin-badge--gold" : "admin-badge--blue"
                      }`}
                    >
                      {isAdmin ? "Quản trị viên" : "Sinh viên"}
                    </span>
                  </td>
                  <td>
                    <span className={`admin-badge ${statusBadge}`}>
                      {statusLabel}
                    </span>
                  </td>
                  <td className="admin-cell-actions">
                    {isAdmin ? (
                      <span
                        className="admin-subtext"
                        aria-label="Tài khoản quản trị không có thao tác"
                      >
                        —
                      </span>
                    ) : (
                      <div className="admin-actions admin-user-actions">
                        {user.status === "pending" && (
                          <>
                            <button
                              type="button"
                              className="admin-btn admin-btn--jade admin-btn--sm"
                              disabled={isBusy}
                              onClick={() => onApprove(user)}
                              aria-label={`Duyệt: ${user.full_name}`}
                            >
                              <CheckCircle2 size={13} aria-hidden="true" />
                              Duyệt
                            </button>
                            <button
                              type="button"
                              className="admin-btn admin-btn--danger admin-btn--sm"
                              disabled={isBusy}
                              onClick={() => onReject(user)}
                              aria-label={`Từ chối: ${user.full_name}`}
                            >
                              <Trash2 size={13} aria-hidden="true" />
                              Từ chối
                            </button>
                          </>
                        )}

                        {user.status === "active" && (
                          <>
                            <button
                              type="button"
                              className="admin-btn admin-btn--sm"
                              disabled={isBusy}
                              onClick={() => onLock(user)}
                              aria-label={`Khóa: ${user.full_name}`}
                            >
                              <Lock size={13} aria-hidden="true" />
                              Khóa
                            </button>
                            <button
                              type="button"
                              className="admin-btn admin-btn--sm"
                              disabled={isBusy}
                              onClick={() => onRevoke(user)}
                              aria-label={`Hủy duyệt: ${user.full_name}`}
                            >
                              <RotateCcw size={13} aria-hidden="true" />
                              Hủy duyệt
                            </button>
                          </>
                        )}

                        {user.status === "locked" && (
                          <>
                            <button
                              type="button"
                              className="admin-btn admin-btn--jade admin-btn--sm"
                              disabled={isBusy}
                              onClick={() => onUnlock(user)}
                              aria-label={`Mở khóa: ${user.full_name}`}
                            >
                              <Unlock size={13} aria-hidden="true" />
                              Mở khóa
                            </button>
                            <button
                              type="button"
                              className="admin-btn admin-btn--sm"
                              disabled={isBusy}
                              onClick={() => onRevoke(user)}
                              aria-label={`Hủy duyệt: ${user.full_name}`}
                            >
                              <RotateCcw size={13} aria-hidden="true" />
                              Hủy duyệt
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
