"use client";

import { useCallback, useState } from "react";
import { Search, Users } from "lucide-react";
import AdminUsersTable from "@/components/admin/AdminUsersTable";
import AdminPageHead from "@/components/admin/AdminPageHead";
import AdminConfirm from "@/components/admin/AdminConfirm";
import KmaSelect from "@/components/ui/KmaSelect";
import {
  DataSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/ui/DataStates";
import { useDemoState } from "@/components/ui/useDemoState";
import QuerySync from "@/components/admin/QuerySync";
import {
  MOCK_ADMIN_PROFILE_RESPONSE,
  MOCK_ADMIN_USERS_RESPONSE,
  type AdminUserAccount,
  type UserMajor,
  type UserRole,
} from "@/lib/mock/admin";

/**
 * Trang Người dùng (/admin/users): lọc vai trò, ngành, trạng thái; khóa và đổi vai trò có xác nhận.
 * Chặn tự khóa / tự hạ quyền và không để hệ thống mất admin đang hoạt động cuối cùng.
 * ?status=locked mở sẵn bộ lọc tài khoản khóa; ?demo= cho trạng thái dữ liệu.
 */

type StatusFilter = "all" | AdminUserAccount["status"];
type PendingAction = { type: "lock" | "role"; user: AdminUserAccount } | null;

const ME = MOCK_ADMIN_PROFILE_RESPONSE.data.id;

// Khóa hay hạ quyền đều bị chặn với chính mình và với admin đang hoạt động cuối cùng
function getBlockReason(users: AdminUserAccount[], target: AdminUserAccount) {
  if (target.id === ME) {
    return "Tài khoản bạn đang dùng: không tự khóa, không tự hạ quyền.";
  }
  const activeAdmins = users.filter((u) => u.role === "admin" && u.status === "active").length;
  if (target.role === "admin" && target.status === "active" && activeAdmins <= 1) {
    return "Phải còn ít nhất một quản trị viên đang hoạt động.";
  }
  return null;
}

export default function AdminUsersPage() {
  const { demoMode, retryDemo } = useDemoState();
  const [users, setUsers] = useState<AdminUserAccount[]>(MOCK_ADMIN_USERS_RESPONSE.data);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | UserRole>("all");
  const [majorFilter, setMajorFilter] = useState<"all" | UserMajor>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [pending, setPending] = useState<PendingAction>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Liên kết có query mở đúng tab/bộ lọc; bỏ query thì về mặc định
  const applyQuery = useCallback((params: URLSearchParams) => {
    const s = params.get("status");
    setStatusFilter(s === "active" || s === "locked" ? s : "all");
  }, []);

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  }

  function patchUser(id: string, patch: Partial<AdminUserAccount>) {
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u)));
  }

  function handleConfirm() {
    if (!pending) return;
    const { type, user } = pending;
    const demoting = type === "role" && user.role === "admin";
    // Kiểm lại lúc xác nhận: danh sách có thể đã đổi từ lúc mở hộp thoại
    const block = type === "lock" || demoting ? getBlockReason(users, user) : null;
    if (block) {
      showToast(block);
    } else if (type === "lock") {
      patchUser(user.id, { status: "locked" });
      showToast(`Đã cập nhật bản mẫu: khóa tài khoản ${user.fullName}.`);
    } else {
      patchUser(user.id, { role: demoting ? "student" : "admin" });
      showToast(
        `Đã cập nhật bản mẫu: ${user.fullName} ${demoting ? "thành sinh viên" : "có quyền quản trị"}.`,
      );
    }
    setPending(null);
  }

  const keyword = query.trim().toLowerCase();
  const filtered = users.filter((u) => {
    if (roleFilter !== "all" && u.role !== roleFilter) return false;
    if (majorFilter !== "all" && u.major !== majorFilter) return false;
    if (statusFilter !== "all" && u.status !== statusFilter) return false;
    if (!keyword) return true;
    return `${u.fullName} ${u.code} ${u.email} ${u.className}`.toLowerCase().includes(keyword);
  });

  const pendingUser = pending?.user;
  const promoting = pending?.type === "role" && pendingUser?.role === "student";

  return (
    <div className="admin-stack">
      <QuerySync apply={applyQuery} />
      <AdminPageHead icon={Users} title="Người dùng" desc="Tra cứu tài khoản, khóa/mở khóa và phân quyền quản trị." />

      {toast && (
        <div className="admin-toast" role="status">
          {toast}
        </div>
      )}

      {demoMode === "loading" ? (
        <DataSkeleton variant="table" count={5} />
      ) : demoMode === "error" ? (
        <ErrorState
          title="Không thể tải danh sách người dùng"
          message="Chưa truy vấn được danh sách tài khoản. Vui lòng thử lại."
          onRetry={retryDemo}
        />
      ) : demoMode === "empty" ? (
        <EmptyState
          title="Chưa có tài khoản nào"
          description="Tài khoản sẽ hiện ở đây sau khi sinh viên đăng ký."
          actionLabel="Tải lại danh sách"
          onAction={retryDemo}
        />
      ) : (
        <>
          <div className="admin-filters">
            <div className="admin-search-wrap">
              <Search size={16} className="admin-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="admin-input admin-search-input"
                placeholder="Tìm theo mã, họ tên, email, lớp..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Tìm người dùng"
              />
            </div>
            <KmaSelect
              ariaLabel="Lọc theo vai trò"
              value={roleFilter}
              onChange={setRoleFilter}
              options={[
                { value: "all", label: "Mọi vai trò" },
                { value: "student", label: "Sinh viên" },
                { value: "admin", label: "Quản trị viên" },
              ]}
            />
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
            <KmaSelect
              ariaLabel="Lọc theo trạng thái"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: "all", label: "Mọi trạng thái" },
                { value: "active", label: "Đang hoạt động" },
                { value: "locked", label: "Đã khóa" },
              ]}
            />
            <span className="admin-count" aria-live="polite">
              {filtered.length} / {users.length} tài khoản
            </span>
          </div>

          <AdminUsersTable
            users={filtered}
            currentUserId={ME}
            blockReason={(user) => getBlockReason(users, user)}
            onLock={(user) => setPending({ type: "lock", user })}
            onUnlock={(user) => {
              patchUser(user.id, { status: "active" });
              showToast(`Đã cập nhật bản mẫu: mở khóa ${user.fullName}.`);
            }}
            onChangeRole={(user) => setPending({ type: "role", user })}
          />
        </>
      )}

      <AdminConfirm
        open={pending !== null}
        title={pending?.type === "lock" ? "Khóa tài khoản?" : promoting ? "Cấp quyền quản trị?" : "Hạ quyền quản trị?"}
        message={
          pending?.type === "lock" ? (
            <p>
              <strong>{pendingUser?.fullName}</strong> ({pendingUser?.code}) sẽ không đăng nhập được cho tới khi
              được mở khóa.
            </p>
          ) : promoting ? (
            <p>
              <strong>{pendingUser?.fullName}</strong> sẽ vào được toàn bộ khu quản trị: sửa tin, duyệt tài liệu, khóa
              tài khoản khác.
            </p>
          ) : (
            <p>
              <strong>{pendingUser?.fullName}</strong> sẽ trở thành sinh viên và mất quyền vào khu quản trị.
            </p>
          )
        }
        confirmLabel={pending?.type === "lock" ? "Khóa tài khoản" : promoting ? "Cấp quyền" : "Hạ quyền"}
        onConfirm={handleConfirm}
        onClose={() => setPending(null)}
      />
    </div>
  );
}
