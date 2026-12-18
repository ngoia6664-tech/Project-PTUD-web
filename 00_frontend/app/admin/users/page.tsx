"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AlertCircle, Search, Users } from "lucide-react";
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
import { ApiError } from "@/lib/api";
import {
  deleteAdminUser,
  getAdminUsers,
  updateAdminUserStatus,
  type AdminUser,
  type AdminUserRole,
  type AdminUserStatus,
} from "@/lib/adminApi";

/**
 * Trang Người dùng (/admin/users) nối API backend thật:
 * - GET /api/admin/users?role=&status=&search= (không gửi query rỗng, debounce tìm kiếm 300ms).
 * - PATCH /api/admin/users/:id/status (Duyệt, Khóa, Mở khóa, Hủy duyệt).
 * - DELETE /api/admin/users/:id (Từ chối tài khoản chờ duyệt, có xác nhận xóa vĩnh viễn).
 * - Hỗ trợ ?status=pending|active|locked và ?demo=loading|empty|error.
 */

type RoleFilter = "all" | AdminUserRole;
type StatusFilter = "all" | AdminUserStatus;

interface FeedbackBanner {
  type: "success" | "error";
  text: string;
}

interface UsersFetchState {
  key: string | null;
  users: AdminUser[];
  error: string | null;
}

const DEBOUNCE_MS = 300;
const RELOAD_ON_STATUSES = new Set([403, 404, 409]);

export default function AdminUsersPage() {
  const router = useRouter();
  const pathname = usePathname();
  const { demoMode, retryDemo } = useDemoState();

  const [queryReady, setQueryReady] = useState(false);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [reloadTick, setReloadTick] = useState(0);

  const [fetchState, setFetchState] = useState<UsersFetchState>({
    key: null,
    users: [],
    error: null,
  });

  const [busyUserIds, setBusyUserIds] = useState<Set<number>>(() => new Set());
  const busyIdsRef = useRef<Set<number>>(new Set());

  const [rejectTarget, setRejectTarget] = useState<AdminUser | null>(null);
  const [lockTarget, setLockTarget] = useState<AdminUser | null>(null);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  const debounceTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  // Đồng bộ query string (?status=pending|active|locked, ?role=student|admin) vào bộ lọc
  const applyQuery = useCallback((params: URLSearchParams) => {
    const s = params.get("status");
    setStatusFilter(
      s === "pending" || s === "active" || s === "locked" ? s : "all",
    );
    const r = params.get("role");
    setRoleFilter(r === "student" || r === "admin" ? r : "all");
    setQueryReady(true);
  }, []);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const showFeedback = useCallback(
    (type: FeedbackBanner["type"], text: string) => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      setFeedback({ type, text });
      feedbackTimerRef.current = window.setTimeout(
        () => {
          setFeedback(null);
        },
        type === "error" ? 5000 : 3200,
      );
    },
    [],
  );

  const requestKey = `${roleFilter}|${statusFilter}|${debouncedQuery}|${reloadTick}`;
  const isLoading = !queryReady || fetchState.key !== requestKey;
  const users = fetchState.users;
  const loadError = fetchState.key === requestKey ? fetchState.error : null;

  useEffect(() => {
    if (demoMode !== "normal" || !queryReady) return;

    let active = true;
    const controller = new AbortController();

    getAdminUsers(
      {
        role: roleFilter === "all" ? undefined : roleFilter,
        status: statusFilter === "all" ? undefined : statusFilter,
        search: debouncedQuery || undefined,
      },
      controller.signal,
    )
      .then((list) => {
        if (!active || controller.signal.aborted) return;
        setFetchState({ key: requestKey, users: list, error: null });
      })
      .catch((err: unknown) => {
        if (!active || controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) {
          // apiFetch đã xóa token và chuyển hướng về /login
          return;
        }
        const message =
          err instanceof Error && err.message
            ? err.message
            : "Chưa truy vấn được danh sách tài khoản. Vui lòng thử lại.";
        setFetchState({ key: requestKey, users: [], error: message });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [demoMode, queryReady, roleFilter, statusFilter, debouncedQuery, reloadTick, requestKey]);

  function reloadUsers() {
    setReloadTick((t) => t + 1);
  }

  function handleQueryChange(nextValue: string) {
    setQuery(nextValue);
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      setDebouncedQuery(nextValue.trim());
    }, DEBOUNCE_MS);
  }

  function resetFilters() {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setQuery("");
    setDebouncedQuery("");
    setRoleFilter("all");
    setStatusFilter("all");
    router.replace(pathname, { scroll: false });
  }

  function markBusy(id: number, busy: boolean) {
    if (busy) {
      busyIdsRef.current.add(id);
    } else {
      busyIdsRef.current.delete(id);
    }
    setBusyUserIds(new Set(busyIdsRef.current));
  }

  async function handleStatusAction(
    user: AdminUser,
    nextStatus: AdminUserStatus,
    actionVerb: string,
  ) {
    if (user.role === "admin" || busyIdsRef.current.has(user.id)) return;

    markBusy(user.id, true);
    try {
      const updated = await updateAdminUserStatus(user.id, nextStatus);
      setFetchState((prev) => {
        const nextUsers =
          statusFilter !== "all" && updated.status !== statusFilter
            ? prev.users.filter((u) => u.id !== user.id)
            : prev.users.map((u) =>
                u.id === user.id ? { ...u, status: updated.status } : u,
              );
        return { ...prev, users: nextUsers };
      });
      showFeedback("success", `${actionVerb} tài khoản ${user.full_name}.`);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        return;
      }
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Không thể cập nhật trạng thái tài khoản.";
      showFeedback("error", message);
      if (err instanceof ApiError && RELOAD_ON_STATUSES.has(err.status)) {
        reloadUsers();
      }
    } finally {
      markBusy(user.id, false);
    }
  }

  async function handleConfirmReject() {
    if (!rejectTarget) return;
    const target = rejectTarget;
    if (target.role === "admin" || busyIdsRef.current.has(target.id)) return;

    markBusy(target.id, true);
    try {
      await deleteAdminUser(target.id);
      setFetchState((prev) => ({
        ...prev,
        users: prev.users.filter((u) => u.id !== target.id),
      }));
      setRejectTarget(null);
      showFeedback(
        "success",
        `Đã từ chối và xóa tài khoản ${target.full_name}.`,
      );
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        return;
      }
      setRejectTarget(null);
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Không thể xóa tài khoản chờ duyệt.";
      showFeedback("error", message);
      if (err instanceof ApiError && RELOAD_ON_STATUSES.has(err.status)) {
        reloadUsers();
      }
    } finally {
      markBusy(target.id, false);
    }
  }

  const hasActiveFilter =
    roleFilter !== "all" || statusFilter !== "all" || debouncedQuery !== "";

  return (
    <div className="admin-stack">
      <QuerySync apply={applyQuery} />
      <AdminPageHead
        icon={Users}
        title="Người dùng"
        desc="Tra cứu tài khoản, duyệt sinh viên đăng ký và quản lý trạng thái hoạt động."
      />

      {feedback &&
        (feedback.type === "error" ? (
          <div className="admin-alert-banner" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{feedback.text}</span>
          </div>
        ) : (
          <div className="admin-toast" role="status">
            {feedback.text}
          </div>
        ))}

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
              <Search
                size={16}
                className="admin-search-icon"
                aria-hidden="true"
              />
              <input
                type="search"
                className="admin-input admin-search-input"
                placeholder="Tìm theo họ tên, email..."
                maxLength={50}
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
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
              ariaLabel="Lọc theo trạng thái"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: "all", label: "Tất cả trạng thái" },
                { value: "pending", label: "Chờ duyệt" },
                { value: "active", label: "Hoạt động" },
                { value: "locked", label: "Bị khóa" },
              ]}
            />
            <span className="admin-count" aria-live="polite">
              {isLoading ? "Đang tải..." : `${users.length} tài khoản`}
            </span>
          </div>

          {isLoading ? (
            <DataSkeleton variant="table" count={5} />
          ) : loadError ? (
            <ErrorState
              title="Không thể tải danh sách người dùng"
              message={loadError}
              onRetry={reloadUsers}
            />
          ) : users.length === 0 ? (
            hasActiveFilter ? (
              <EmptyState
                title="Không tìm thấy người dùng phù hợp"
                description="Không có tài khoản nào khớp bộ lọc hoặc từ khóa tìm kiếm hiện tại."
                actionLabel="Xóa bộ lọc"
                onAction={resetFilters}
              />
            ) : (
              <EmptyState
                title="Chưa có tài khoản nào"
                description="Tài khoản sẽ hiện ở đây sau khi sinh viên đăng ký."
                actionLabel="Tải lại danh sách"
                onAction={reloadUsers}
              />
            )
          ) : (
            <AdminUsersTable
              users={users}
              busyUserIds={busyUserIds}
              onApprove={(user) =>
                handleStatusAction(user, "active", "Đã duyệt")
              }
              onReject={(user) => setRejectTarget(user)}
              onLock={setLockTarget}
              onUnlock={(user) =>
                handleStatusAction(user, "active", "Đã mở khóa")
              }
              onRevoke={(user) =>
                handleStatusAction(user, "pending", "Đã hủy duyệt")
              }
            />
          )}
        </>
      )}

      <AdminConfirm
        open={lockTarget !== null}
        title="Khóa tài khoản?"
        message={lockTarget && <p>{lockTarget.full_name} ({lockTarget.email})</p>}
        confirmLabel="Khóa"
        busy={lockTarget !== null && busyUserIds.has(lockTarget.id)}
        onConfirm={async () => {
          if (!lockTarget) return;
          await handleStatusAction(lockTarget, "locked", "Đã khóa");
          setLockTarget(null);
        }}
        onClose={() => setLockTarget(null)}
      />

      <AdminConfirm
        open={rejectTarget !== null}
        title="Từ chối tài khoản?"
        message={
          rejectTarget ? (
            <>
              <p>Xóa vĩnh viễn tài khoản này? Sinh viên sẽ không được báo.</p>
              <p className="admin-subtext">
                {rejectTarget.full_name} ({rejectTarget.email})
              </p>
            </>
          ) : null
        }
        confirmLabel="Từ chối & xóa"
        busy={rejectTarget !== null && busyUserIds.has(rejectTarget.id)}
        onConfirm={handleConfirmReject}
        onClose={() => setRejectTarget(null)}
      />
    </div>
  );
}
