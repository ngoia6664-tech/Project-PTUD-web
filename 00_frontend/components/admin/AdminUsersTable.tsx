"use client";

import { Lock, ShieldCheck, ShieldOff, Unlock } from "lucide-react";
import type { AdminUserAccount } from "@/lib/mock/admin";

/**
 * Bảng người dùng (/admin/users): mã, họ tên/email, lớp/ngành, vai trò, trạng thái và thao tác.
 * Khóa và đổi vai trò đi qua hộp thoại xác nhận ở trang; nút bị chặn ghi rõ lý do ngay dưới.
 */

interface AdminUsersTableProps {
  users: AdminUserAccount[];
  currentUserId: string;
  /** Lý do không được thao tác (tự khóa, hạ admin cuối cùng...), null nếu được phép. */
  blockReason: (user: AdminUserAccount) => string | null;
  onLock: (user: AdminUserAccount) => void;
  onUnlock: (user: AdminUserAccount) => void;
  onChangeRole: (user: AdminUserAccount) => void;
}

export default function AdminUsersTable({
  users,
  currentUserId,
  blockReason,
  onLock,
  onUnlock,
  onChangeRole,
}: AdminUsersTableProps) {
  return (
    <section className="admin-card admin-card--flush">
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Mã</th>
              <th>Họ và tên / Email</th>
              <th>Lớp · Ngành</th>
              <th>Vai trò</th>
              <th>Trạng thái</th>
              <th className="admin-th-actions">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr>
                <td colSpan={6} className="admin-empty-cell">
                  Không tìm thấy người dùng khớp bộ lọc.
                </td>
              </tr>
            ) : (
              users.map((user) => {
                const isActive = user.status === "active";
                const isAdmin = user.role === "admin";
                const lockBlock = isActive ? blockReason(user) : null;
                const roleBlock = isAdmin ? blockReason(user) : null;
                const note = lockBlock ?? roleBlock;
                return (
                  <tr key={user.id}>
                    <td className="admin-num admin-code-cell">{user.code}</td>
                    <td className="admin-cell-main">
                      <strong className="admin-cell-title">
                        {user.fullName}
                        {user.id === currentUserId && <span className="admin-badge admin-badge--you">Bạn</span>}
                      </strong>
                      <span className="admin-subtext">{user.email}</span>
                    </td>
                    <td className="admin-nowrap">
                      {user.className} · {user.major}
                    </td>
                    <td>
                      <span className={`admin-badge ${isAdmin ? "admin-badge--gold" : "admin-badge--blue"}`}>
                        {isAdmin ? "Quản trị viên" : "Sinh viên"}
                      </span>
                    </td>
                    <td>
                      <span className={`admin-badge ${isActive ? "admin-badge--jade" : "admin-badge--crimson-soft"}`}>
                        {isActive ? "Đang hoạt động" : "Đã khóa"}
                      </span>
                    </td>
                    <td className="admin-cell-actions">
                      <div className="admin-actions">
                        {isActive ? (
                          <button
                            type="button"
                            className="admin-btn admin-btn--sm"
                            disabled={lockBlock !== null}
                            onClick={() => onLock(user)}
                            aria-label={`Khóa: ${user.fullName}`}
                          >
                            <Lock size={13} aria-hidden="true" />
                            Khóa
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="admin-btn admin-btn--jade admin-btn--sm"
                            onClick={() => onUnlock(user)}
                            aria-label={`Mở khóa: ${user.fullName}`}
                          >
                            <Unlock size={13} aria-hidden="true" />
                            Mở khóa
                          </button>
                        )}
                        <button
                          type="button"
                          className="admin-btn admin-btn--sm"
                          disabled={roleBlock !== null}
                          onClick={() => onChangeRole(user)}
                          aria-label={`${isAdmin ? "Hạ xuống sinh viên" : "Cấp quyền admin"}: ${user.fullName}`}
                        >
                          {isAdmin ? <ShieldOff size={13} aria-hidden="true" /> : <ShieldCheck size={13} aria-hidden="true" />}
                          {isAdmin ? "Hạ xuống sinh viên" : "Cấp quyền admin"}
                        </button>
                      </div>
                      {note && <span className="admin-subtext admin-block-note">{note}</span>}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
