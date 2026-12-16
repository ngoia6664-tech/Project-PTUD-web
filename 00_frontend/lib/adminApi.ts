import { apiFetch } from "@/lib/api";

/**
 * Helper gọi API khu vực Quản trị (/api/admin/*).
 * Dùng lại apiFetch từ @/lib/api (tự gắn Bearer JWT, dùng NEXT_PUBLIC_API_URL,
 * đọc lỗi message/loi và tự chuyển về /login khi gặp 401).
 */

export type AdminUserRole = "student" | "admin";
export type AdminUserStatus = "pending" | "active" | "locked";

export interface AdminUser {
  id: number;
  email: string;
  full_name: string;
  role: AdminUserRole;
  status: AdminUserStatus;
  created_at: string;
}

export type AdminDocumentCategory =
  | "it"
  | "security"
  | "electronics"
  | "general"
  | "other";

export type AdminDocumentStatus = "pending" | "approved" | "rejected";

export interface AdminDocument {
  id: number;
  user_id: number;
  title: string;
  description: string | null;
  url: string;
  category: AdminDocumentCategory;
  created_at: string;
  updated_at: string | null;
  status: AdminDocumentStatus;
  reject_reason: string | null;
}

export interface GetAdminUsersParams {
  role?: AdminUserRole;
  status?: AdminUserStatus;
  search?: string;
}

export interface GetAdminDocumentsParams {
  userId?: number;
  category?: AdminDocumentCategory;
  status?: AdminDocumentStatus;
  search?: string;
}

interface GetAdminUsersResponse {
  ok?: boolean;
  message?: string;
  users?: AdminUser[];
}

interface UpdateUserStatusResponse {
  ok?: boolean;
  message?: string;
  user?: {
    id: number;
    full_name: string;
    email: string;
    status: AdminUserStatus;
  };
}

interface GetAdminDocumentsResponse {
  ok?: boolean;
  message?: string;
  /** Backend trả mảng tài liệu dưới key số ít `document` */
  document?: AdminDocument[];
}

const MAX_USER_SEARCH_LENGTH = 50;

export async function getAdminUsers(
  params: GetAdminUsersParams = {},
  signal?: AbortSignal,
): Promise<AdminUser[]> {
  const qs = new URLSearchParams();
  if (params.role) {
    qs.set("role", params.role);
  }
  if (params.status) {
    qs.set("status", params.status);
  }
  const cleanSearch = params.search?.trim().slice(0, MAX_USER_SEARCH_LENGTH);
  if (cleanSearch) {
    qs.set("search", cleanSearch);
  }

  const queryString = qs.toString();
  const path = queryString ? `/admin/users?${queryString}` : "/admin/users";

  const response = await apiFetch<GetAdminUsersResponse>(path, {
    method: "GET",
    redirectOn401: true,
    signal,
  });

  if (!response || response.ok === false || !Array.isArray(response.users)) {
    throw new Error(
      response?.message || "Không thể tải danh sách người dùng từ máy chủ.",
    );
  }

  return response.users;
}

export async function updateAdminUserStatus(
  id: number,
  status: AdminUserStatus,
): Promise<{
  id: number;
  full_name: string;
  email: string;
  status: AdminUserStatus;
  message: string;
}> {
  const response = await apiFetch<UpdateUserStatusResponse>(
    `/admin/users/${encodeURIComponent(String(id))}/status`,
    {
      method: "PATCH",
      body: { status },
      redirectOn401: true,
    },
  );

  if (!response || response.ok === false || !response.user) {
    throw new Error(
      response?.message || "Không thể cập nhật trạng thái tài khoản.",
    );
  }

  return {
    ...response.user,
    message: response.message || "Cập nhật trạng thái tài khoản thành công.",
  };
}

export async function deleteAdminUser(id: number): Promise<void> {
  await apiFetch<null>(`/admin/users/${encodeURIComponent(String(id))}`, {
    method: "DELETE",
    redirectOn401: true,
  });
}

export async function getAdminDocuments(
  params: GetAdminDocumentsParams = {},
  signal?: AbortSignal,
): Promise<AdminDocument[]> {
  const qs = new URLSearchParams();
  if (typeof params.userId === "number" && Number.isInteger(params.userId)) {
    qs.set("userId", String(params.userId));
  }
  if (params.category) {
    qs.set("category", params.category);
  }
  if (params.status) {
    qs.set("status", params.status);
  }
  const cleanSearch = params.search?.trim();
  if (cleanSearch) {
    qs.set("search", cleanSearch);
  }

  const queryString = qs.toString();
  const path = queryString
    ? `/admin/documents?${queryString}`
    : "/admin/documents";

  const response = await apiFetch<GetAdminDocumentsResponse>(path, {
    method: "GET",
    redirectOn401: true,
    signal,
  });

  if (!response || response.ok === false || !Array.isArray(response.document)) {
    throw new Error(
      response?.message || "Không thể tải danh sách tài liệu từ máy chủ.",
    );
  }

  return response.document;
}
