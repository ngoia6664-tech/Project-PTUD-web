import { ApiError, apiFetch } from "@/lib/api";
import {
  getPeriodTimeRange,
  type ScheduleEvent,
  type ScheduleEventType,
  type WeekDay,
} from "@/lib/mock/dashboard";

export type ScheduleDayOfWeek = 2 | 3 | 4 | 5 | 6;

export interface ApiScheduleItem {
  id: number;
  subject: string;
  room: string | null;
  start_period: number;
  end_period: number;
  day_of_week: ScheduleDayOfWeek;
  valid_from: string; // 'YYYY-MM-DD'
  valid_to: string; // 'YYYY-MM-DD'
  note: string | null;
}

export interface SchedulePayload {
  subject: string;
  room: string | null;
  start_period: number;
  end_period: number;
  day_of_week: ScheduleDayOfWeek;
  valid_from: string; // 'YYYY-MM-DD'
  valid_to: string; // 'YYYY-MM-DD'
  note: string | null;
}

export type ScheduleFieldName = keyof SchedulePayload;
export type ScheduleFieldErrors = Partial<Record<ScheduleFieldName, string[]>>;

export interface ScheduleItemEvent extends ScheduleEvent {
  apiId: number;
  validFrom: string; // 'YYYY-MM-DD'
  validTo: string; // 'YYYY-MM-DD'
  rawRoom: string | null;
  rawNote: string | null;
}

interface GetSchedulesApiResponse {
  ok: boolean;
  message?: string;
  schedule?: ApiScheduleItem[];
}

interface SingleScheduleApiResponse {
  ok: boolean;
  message?: string;
  schedule?: ApiScheduleItem;
}

interface DeleteScheduleApiResponse {
  ok: boolean;
  message?: string;
  id?: number;
}

const VALID_FIELD_NAMES = new Set<string>([
  "subject",
  "room",
  "start_period",
  "end_period",
  "day_of_week",
  "valid_from",
  "valid_to",
  "note",
]);

/**
 * Giữ nguyên chuỗi ngày YYYY-MM-DD, KHÔNG dùng new Date để tránh lệch múi giờ.
 */
export function normalizeDateString(raw: string): string {
  const trimmed = raw.trim();
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
  return match ? match[1] : trimmed;
}

/**
 * Định dạng hiển thị DD/MM/YYYY thuần chuỗi từ YYYY-MM-DD (không dùng new Date).
 */
export function formatYmdToDmy(ymd: string): string {
  const clean = normalizeDateString(ymd);
  const parts = clean.split("-");
  if (parts.length !== 3) return clean;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function normalizeScheduleItem(raw: ApiScheduleItem): ApiScheduleItem {
  return {
    id: Number(raw.id),
    subject: String(raw.subject ?? ""),
    room:
      typeof raw.room === "string" && raw.room.trim() !== ""
        ? raw.room.trim()
        : null,
    start_period: Number(raw.start_period),
    end_period: Number(raw.end_period),
    day_of_week: Number(raw.day_of_week) as ScheduleDayOfWeek,
    valid_from: normalizeDateString(String(raw.valid_from ?? "")),
    valid_to: normalizeDateString(String(raw.valid_to ?? "")),
    note:
      typeof raw.note === "string" && raw.note.trim() !== ""
        ? raw.note.trim()
        : null,
  };
}

/**
 * Đóng gói đầy đủ các trường cho POST/PUT, tuyệt đối KHÔNG đưa id vào body.
 */
function buildScheduleBody(payload: SchedulePayload): SchedulePayload {
  const trimmedRoom =
    typeof payload.room === "string" ? payload.room.trim() : "";
  const trimmedNote =
    typeof payload.note === "string" ? payload.note.trim() : "";

  return {
    subject: payload.subject.trim(),
    room: trimmedRoom !== "" ? trimmedRoom : null,
    start_period: Number(payload.start_period),
    end_period: Number(payload.end_period),
    day_of_week: Number(payload.day_of_week) as ScheduleDayOfWeek,
    valid_from: normalizeDateString(payload.valid_from),
    valid_to: normalizeDateString(payload.valid_to),
    note: trimmedNote !== "" ? trimmedNote : null,
  };
}

function inferEventType(
  subject: string,
  room: string | null,
): ScheduleEventType {
  const text = `${subject} ${room ?? ""}`.toLowerCase();
  if (
    text.includes("thực hành") ||
    text.includes("(th)") ||
    text.includes("phòng th") ||
    /\blab\b/.test(text)
  ) {
    return "lab";
  }
  if (text.includes("tự học") || text.includes("ôn tập")) {
    return "self";
  }
  if (text.includes("clb") || text.includes("cá nhân") || text.includes("họp")) {
    return "personal";
  }
  return "class";
}

const COLOR_BY_TYPE: Record<ScheduleEventType, string> = {
  class: "var(--sp-class)",
  lab: "var(--sp-lab)",
  self: "var(--sp-self)",
  personal: "var(--sp-personal)",
};

export function mapApiScheduleToEvent(item: ApiScheduleItem): ScheduleItemEvent {
  const normalized = normalizeScheduleItem(item);
  const { startTime, endTime } = getPeriodTimeRange(
    normalized.start_period,
    normalized.end_period,
  );
  const eventType = inferEventType(normalized.subject, normalized.room);
  const periodLabel =
    normalized.start_period === normalized.end_period
      ? `Tiết ${normalized.start_period}`
      : `Tiết ${normalized.start_period}–${normalized.end_period}`;

  return {
    id: String(normalized.id),
    apiId: normalized.id,
    courseCode: periodLabel,
    courseName: normalized.subject,
    room: normalized.room ?? "",
    rawRoom: normalized.room,
    lecturer: "",
    dayOfWeek: normalized.day_of_week as WeekDay,
    startPeriod: normalized.start_period,
    endPeriod: normalized.end_period,
    startTime,
    endTime,
    color: COLOR_BY_TYPE[eventType],
    eventType,
    source: "personal",
    repeatWeekly: normalized.valid_from !== normalized.valid_to,
    note: normalized.note ?? undefined,
    rawNote: normalized.note,
    validFrom: normalized.valid_from,
    validTo: normalized.valid_to,
  };
}

/**
 * Trích xuất lỗi theo từng trường khi backend trả HTTP 400:
 * { ok: false, message, error: { tenTruong: [thongBao] } }
 */
export function extractScheduleFieldErrors(err: unknown): ScheduleFieldErrors {
  if (!(err instanceof ApiError) || err.status !== 400) return {};
  if (!err.data || typeof err.data !== "object") return {};

  const rawError = (err.data as { error?: unknown }).error;
  if (!rawError || typeof rawError !== "object") return {};

  const result: ScheduleFieldErrors = {};
  for (const [key, value] of Object.entries(
    rawError as Record<string, unknown>,
  )) {
    if (!VALID_FIELD_NAMES.has(key)) continue;
    if (Array.isArray(value)) {
      const messages = value.filter(
        (m): m is string => typeof m === "string" && m.trim() !== "",
      );
      if (messages.length > 0) {
        result[key as ScheduleFieldName] = messages;
      }
    } else if (typeof value === "string" && value.trim() !== "") {
      result[key as ScheduleFieldName] = [value.trim()];
    }
  }
  return result;
}

/**
 * Trích xuất danh sách lịch trùng khi backend trả HTTP 409:
 * { ok: false, message, conflicts: Array<ApiScheduleItem> }
 */
export function extractScheduleConflicts(err: unknown): ApiScheduleItem[] {
  if (!(err instanceof ApiError) || err.status !== 409) return [];
  if (!err.data || typeof err.data !== "object") return [];

  const rawConflicts = (err.data as { conflicts?: unknown }).conflicts;
  if (!Array.isArray(rawConflicts)) return [];

  return rawConflicts
    .filter((item): item is ApiScheduleItem => Boolean(item && typeof item === "object"))
    .map(normalizeScheduleItem);
}

export async function getSchedules(): Promise<ApiScheduleItem[]> {
  const response = await apiFetch<GetSchedulesApiResponse>("/schedules", {
    method: "GET",
    redirectOn401: true,
  });

  if (
    !response ||
    response.ok === false ||
    !Array.isArray(response.schedule)
  ) {
    throw new Error(
      response?.message || "Không thể tải danh sách lịch học từ máy chủ.",
    );
  }

  return response.schedule.map(normalizeScheduleItem);
}

export async function createSchedule(
  payload: SchedulePayload,
): Promise<ApiScheduleItem> {
  const response = await apiFetch<SingleScheduleApiResponse>("/schedules", {
    method: "POST",
    body: buildScheduleBody(payload),
    redirectOn401: true,
  });

  if (!response || response.ok === false || !response.schedule) {
    throw new Error(response?.message || "Không thể thêm buổi học mới.");
  }

  return normalizeScheduleItem(response.schedule);
}

export async function updateSchedule(
  id: number | string,
  payload: SchedulePayload,
): Promise<ApiScheduleItem> {
  const cleanId = String(id).trim();
  const response = await apiFetch<SingleScheduleApiResponse>(
    `/schedules/${encodeURIComponent(cleanId)}`,
    {
      method: "PUT",
      body: buildScheduleBody(payload),
      redirectOn401: true,
    },
  );

  if (!response || response.ok === false || !response.schedule) {
    throw new Error(response?.message || "Không thể cập nhật buổi học.");
  }

  return normalizeScheduleItem(response.schedule);
}

export async function deleteSchedule(
  id: number | string,
): Promise<{ id: number; message: string }> {
  const cleanId = String(id).trim();
  const response = await apiFetch<DeleteScheduleApiResponse>(
    `/schedules/${encodeURIComponent(cleanId)}`,
    {
      method: "DELETE",
      redirectOn401: true,
    },
  );

  if (!response || response.ok === false) {
    throw new Error(response?.message || "Không thể xóa buổi học.");
  }

  return {
    id: response.id !== undefined ? Number(response.id) : Number(cleanId),
    message: response.message || "Đã xóa buổi học.",
  };
}
