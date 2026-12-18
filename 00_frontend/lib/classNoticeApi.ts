import { apiFetch } from "@/lib/api";

// Thông báo nghỉ học / đổi phòng / học bù của một lớp
export type ClassNoticeType = "cancel" | "room_change" | "makeup";

export const CLASS_NOTICE_LABELS: Record<ClassNoticeType, string> = {
  cancel: "Nghỉ học",
  room_change: "Đổi phòng",
  makeup: "Học bù",
};

export interface ClassNotice {
  id: number;
  class_name: string;
  subject_name: string;
  notice_type: ClassNoticeType;
  notice_date: string; // YYYY-MM-DD
  start_period: number | null;
  end_period: number | null;
  room: string | null;
  note: string | null;
  created_at: string;
}

export interface ClassNoticeInput {
  class_name: string;
  subject_name: string;
  notice_type: ClassNoticeType;
  notice_date: string;
  start_period?: number | null;
  end_period?: number | null;
  room?: string | null;
  note?: string | null;
}

interface NoticesResponse {
  ok?: boolean;
  message?: string;
  notices?: ClassNotice[];
}

export async function getAdminClassNotices(signal?: AbortSignal): Promise<ClassNotice[]> {
  const res = await apiFetch<NoticesResponse>("/admin/class-notices", { method: "GET", signal });
  if (!res || res.ok === false || !Array.isArray(res.notices)) {
    throw new Error(res?.message || "Không thể tải danh sách thông báo.");
  }
  return res.notices;
}

export async function createClassNotice(input: ClassNoticeInput): Promise<ClassNotice> {
  const res = await apiFetch<{ ok?: boolean; message?: string; notice?: ClassNotice }>(
    "/admin/class-notices",
    { method: "POST", body: input },
  );
  if (!res || res.ok === false || !res.notice) throw new Error(res?.message || "Không thể tạo thông báo.");
  return res.notice;
}

export async function deleteClassNotice(id: number): Promise<void> {
  const res = await apiFetch<{ ok?: boolean; message?: string }>(
    `/admin/class-notices/${encodeURIComponent(String(id))}`,
    { method: "DELETE" },
  );
  if (!res || res.ok === false) throw new Error(res?.message || "Không thể xóa thông báo.");
}

// Sinh viên: thông báo của lớp mình (server tự lấy lớp theo tài khoản)
export async function getMyClassNotices(signal?: AbortSignal): Promise<ClassNotice[]> {
  const res = await apiFetch<NoticesResponse>("/class-notices", { method: "GET", signal });
  return Array.isArray(res?.notices) ? res.notices : [];
}
