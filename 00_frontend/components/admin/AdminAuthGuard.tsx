"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DataSkeleton, ErrorState } from "@/components/ui/DataStates";
import { ApiError, apiFetch, getAuthToken } from "@/lib/api";
import "./admin.css";

/**
 * Lớp bảo vệ giao diện cho khu vực /admin/* (client component bọc trong Server Layout).
 * - Không có token -> router.replace("/login").
 * - Có token -> gọi GET /auth/me:
 *   - role === "admin" -> cho hiển thị nội dung quản trị.
 *   - role !== "admin" -> router.replace("/dashboard").
 *   - 401 -> apiFetch tự xóa token và chuyển hướng về /login.
 * - Trong lúc chờ kiểm tra: chỉ hiện DataSkeleton, KHÔNG render nội dung admin.
 * - Lưu ý: đây chỉ là chặn giao diện cho tiện; phân quyền thật nằm ở backend (verifyToken + requireAdmin).
 */

interface AdminAuthGuardProps {
  children: React.ReactNode;
  fontClassName?: string;
}

export interface AdminAuthUser {
  id: number;
  student_code?: string;
  full_name: string;
  email: string;
  major?: string;
  class_name?: string;
  admission_year?: number;
  role: string;
  status?: string;
}

const AdminUserContext = createContext<AdminAuthUser | null>(null);

export function useAdminUser(): AdminAuthUser | null {
  return useContext(AdminUserContext);
}

interface AuthMeResponse {
  ok?: boolean;
  message?: string;
  user?: AdminAuthUser;
}

interface GuardState {
  status: "checking" | "authorized" | "error";
  user: AdminAuthUser | null;
  error: string | null;
}

export default function AdminAuthGuard({
  children,
  fontClassName = "",
}: AdminAuthGuardProps) {
  const router = useRouter();
  const [guardState, setGuardState] = useState<GuardState>({
    status: "checking",
    user: null,
    error: null,
  });
  const [checkTick, setCheckTick] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const token = getAuthToken();
    if (!token) {
      router.replace("/login");
      return () => {
        active = false;
        controller.abort();
      };
    }

    apiFetch<AuthMeResponse>("/auth/me", {
      method: "GET",
      redirectOn401: true,
      signal: controller.signal,
    })
      .then((res) => {
        if (!active || controller.signal.aborted) return;
        if (res?.ok !== false && res?.user?.role === "admin") {
          setGuardState({
            status: "authorized",
            user: res.user,
            error: null,
          });
          return;
        }
        router.replace("/dashboard");
      })
      .catch((err: unknown) => {
        if (!active || controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) {
          // apiFetch đã tự xóa token và chuyển hướng về /login
          return;
        }
        const message =
          err instanceof Error && err.message
            ? err.message
            : "Không thể kiểm tra quyền quản trị. Vui lòng thử lại.";
        setGuardState({ status: "error", user: null, error: message });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [router, checkTick]);

  function handleRetry() {
    setGuardState({ status: "checking", user: null, error: null });
    setCheckTick((t) => t + 1);
  }

  if (guardState.status === "authorized" && guardState.user) {
    return (
      <AdminUserContext.Provider value={guardState.user}>
        {children}
      </AdminUserContext.Provider>
    );
  }

  return (
    <div className={`admin-root ${fontClassName}`.trim()} lang="vi">
      <main className="admin-content" aria-busy={guardState.status === "checking"}>
        {guardState.status === "error" ? (
          <ErrorState
            title="Không thể xác thực quyền quản trị"
            message={
              guardState.error ??
              "Không thể kiểm tra phiên đăng nhập. Vui lòng thử lại."
            }
            onRetry={handleRetry}
          />
        ) : (
          <DataSkeleton variant="cards" count={4} />
        )}
      </main>
    </div>
  );
}
