import { apiFetch } from "@/lib/api";

export interface AdminNews {
  id: number;
  title: string;
  category: "hoc-vu" | "hoc-bong" | "su-kien" | "thong-bao";
  published_at: string | null;
  source_name: string | null;
  source_url: string | null;
  is_visible: boolean;
  is_edited: boolean;
  fetched_at: string;
}

export interface NewsSyncResult {
  inserted: number;
  updated: number;
  skipped: number;
  failed: { source: string; reason: string }[];
}

interface GetAdminNewsResponse {
  ok?: boolean;
  message?: string;
  news?: AdminNews[];
}

interface SyncAdminNewsResponse {
  ok?: boolean;
  message?: string;
  result?: NewsSyncResult;
}

export interface AdminNewsUpdate {
  title: string;
  summary: string | null;
  content: string;
  category: AdminNews["category"];
}

export interface AdminNewsDetail extends AdminNewsUpdate {
  id: number;
  published_at: string | null;
  source_name: string | null;
  source_url: string | null;
  attachment_url: string | null;
  is_edited: boolean;
}

interface AdminNewsDetailResponse {
  ok?: boolean;
  message?: string;
  news?: AdminNewsDetail;
}

interface UpdateAdminNewsResponse {
  ok?: boolean;
  message?: string;
  news?: AdminNewsUpdate & Pick<AdminNews, "id" | "is_edited">;
}

interface DeleteAdminNewsResponse {
  ok?: boolean;
  message?: string;
  id?: number;
}

export async function syncAdminNews(): Promise<NewsSyncResult> {
  const response = await apiFetch<SyncAdminNewsResponse>("/admin/news/sync", {
    method: "POST",
    redirectOn401: true,
  });
  if (!response || response.ok === false || !response.result) {
    throw new Error(response?.message || "Không thể đồng bộ tin tức.");
  }
  return response.result;
}

export async function getAdminNews(
  limit = 100,
  signal?: AbortSignal,
): Promise<AdminNews[]> {
  const qs = new URLSearchParams({ limit: String(limit) });
  const response = await apiFetch<GetAdminNewsResponse>(`/admin/news?${qs}`, {
    method: "GET",
    redirectOn401: true,
    signal,
  });
  if (!response || response.ok === false || !Array.isArray(response.news)) {
    throw new Error(response?.message || "Không thể tải danh sách tin tức từ máy chủ.");
  }
  return response.news;
}

export async function getAdminNewsDetail(id: number): Promise<AdminNewsDetail> {
  const response = await apiFetch<AdminNewsDetailResponse>(
    `/admin/news/${encodeURIComponent(String(id))}`,
    { method: "GET", redirectOn401: true },
  );
  if (!response || response.ok === false || !response.news) {
    throw new Error(response?.message || "Không thể tải nội dung tin.");
  }
  return response.news;
}

export async function updateAdminNews(
  id: number,
  payload: AdminNewsUpdate,
): Promise<AdminNewsUpdate & Pick<AdminNews, "id" | "is_edited">> {
  const response = await apiFetch<UpdateAdminNewsResponse>(
    `/admin/news/${encodeURIComponent(String(id))}`,
    {
      method: "PUT",
      body: payload,
      redirectOn401: true,
    },
  );
  if (!response || response.ok === false || !response.news) {
    throw new Error(response?.message || "Không thể sửa tin.");
  }
  return response.news;
}

/** PATCH /admin/news/:id/visibility: ẩn/hiện tin với sinh viên (không xóa). */
export async function setAdminNewsVisibility(id: number, isVisible: boolean): Promise<void> {
  const response = await apiFetch<{ ok?: boolean; message?: string }>(
    `/admin/news/${encodeURIComponent(String(id))}/visibility`,
    { method: "PATCH", body: { is_visible: isVisible }, redirectOn401: true },
  );
  if (!response || response.ok === false) {
    throw new Error(response?.message || "Không thể đổi trạng thái hiển thị.");
  }
}

export async function deleteAdminNews(id: number): Promise<void> {
  const response = await apiFetch<DeleteAdminNewsResponse>(
    `/admin/news/${encodeURIComponent(String(id))}`,
    { method: "DELETE", redirectOn401: true },
  );
  if (!response || response.ok === false || response.id !== id) {
    throw new Error(response?.message || "Không thể xóa tin.");
  }
}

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

interface UpdateAdminDocumentStatusResponse {
  ok?: boolean;
  message?: string;
  document?: AdminDocument;
}

export async function updateAdminDocumentStatus(
  id: number,
  status: AdminDocumentStatus,
  rejectReason?: string,
): Promise<AdminDocument> {
  const reason = rejectReason?.trim();
  if (status === "rejected" && (!reason || reason.length > 150)) {
    throw new Error("Lý do từ chối phải có từ 1 đến 150 ký tự.");
  }
  const response = await apiFetch<UpdateAdminDocumentStatusResponse>(
    `/admin/documents/${encodeURIComponent(String(id))}/status`,
    {
      method: "PATCH",
      body: { status, ...(status === "rejected" ? { reject_reason: reason } : {}) },
      redirectOn401: true,
    },
  );
  if (!response || response.ok === false || !response.document) {
    throw new Error(response?.message || "Không thể cập nhật trạng thái tài liệu.");
  }
  return response.document;
}

export interface AdminScheduleClass {
  class_name: string;
  students_imported: number;
}

export interface AdminScheduleSession {
  subject_name: string;
  subject_code: string;
  weekday: number;
  start_period: number;
  end_period: number;
  room: string;
  start_date: string;
  end_date: string;
  student_count: number;
}

export interface AdminCurriculumCourse {
  course_code: string;
  cohort: string;
  course_name: string;
  credits: number;
  block_name: string;
  is_elective: boolean;
  student_count: number;
}

interface GetAdminScheduleClassesResponse {
  ok?: boolean;
  message?: string;
  classes?: AdminScheduleClass[];
}

interface GetAdminClassScheduleResponse {
  ok?: boolean;
  message?: string;
  sessions?: AdminScheduleSession[];
}

interface GetAdminCurriculumCoursesResponse {
  ok?: boolean;
  message?: string;
  courses?: AdminCurriculumCourse[];
}

export async function getAdminScheduleClasses(
  signal?: AbortSignal,
): Promise<AdminScheduleClass[]> {
  const response = await apiFetch<GetAdminScheduleClassesResponse>("/admin/schedule/classes", {
    method: "GET",
    redirectOn401: true,
    signal,
  });
  if (!response || response.ok === false || !Array.isArray(response.classes)) {
    throw new Error(response?.message || "Không thể tải danh sách lớp từ máy chủ.");
  }
  return response.classes;
}

export async function getAdminClassSchedule(
  className: string,
  signal?: AbortSignal,
): Promise<AdminScheduleSession[]> {
  const response = await apiFetch<GetAdminClassScheduleResponse>(
    `/admin/schedule?class_name=${encodeURIComponent(className)}`,
    { method: "GET", redirectOn401: true, signal },
  );
  if (!response || response.ok === false || !Array.isArray(response.sessions)) {
    throw new Error(response?.message || "Không thể tải lịch học của lớp từ máy chủ.");
  }
  return response.sessions;
}

/** Backend bắt buộc có khóa (CT9, AT21...), thiếu hoặc sai thì trả 400. */
export async function getAdminCurriculumCourses(
  cohort: string,
  signal?: AbortSignal,
): Promise<AdminCurriculumCourse[]> {
  const response = await apiFetch<GetAdminCurriculumCoursesResponse>(
    `/admin/curriculum/courses?cohort=${encodeURIComponent(cohort)}`,
    { method: "GET", redirectOn401: true, signal },
  );
  if (!response || response.ok === false || !Array.isArray(response.courses)) {
    throw new Error(response?.message || "Không thể tải chương trình đào tạo từ máy chủ.");
  }
  return response.courses;
}

export interface AdminGradeScaleRow {
  letter: string;
  minScore: number; // điểm học phần (thang 10) thấp nhất của mức này
  points: number; // điểm hệ 4
}

/** Thang điểm đang dùng để tính GPA, từ cao xuống thấp. */
export async function getAdminGradeScale(signal?: AbortSignal): Promise<AdminGradeScaleRow[]> {
  const response = await apiFetch<{ ok?: boolean; message?: string; scale?: AdminGradeScaleRow[] }>(
    "/admin/grade-scale",
    { method: "GET", redirectOn401: true, signal },
  );
  if (!response || response.ok === false || !Array.isArray(response.scale)) {
    throw new Error(response?.message || "Không thể tải thang điểm từ máy chủ.");
  }
  return response.scale;
}
