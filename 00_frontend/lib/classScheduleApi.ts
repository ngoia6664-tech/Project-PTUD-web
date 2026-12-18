import { apiFetch } from "@/lib/api";
import { getPeriodTimeRange, type ScheduleEvent } from "@/lib/mock/dashboard";
import type { ScheduleItemEvent } from "@/lib/scheduleApi";
import { academicTermOf, termCode, type AcademicTerm } from "@/lib/studentTerm";

export type ClassWeekDay = 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface CalendarDay {
  day: ClassWeekDay;
  label: string;
  short: string;
  dateHint: string;
  iso?: string;
}

export interface ApiClassSession {
  id: number;
  subject_name: string;
  subject_code: string;
  weekday: ClassWeekDay;
  start_period: number;
  end_period: number;
  room: string | null;
  teacher: string | null;
  start_date: string;
  end_date: string;
}

// Mở rộng riêng lịch nhập để có cuối tuần, không đổi kiểu mock và API lịch cá nhân.
export interface ClassScheduleEvent
  extends Omit<ScheduleEvent, "dayOfWeek" | "source"> {
  source: "class";
  dayOfWeek: ClassWeekDay;
  validFrom: string;
  validTo: string;
}

export type CalendarEvent = ScheduleItemEvent | ClassScheduleEvent;

export interface ScheduleTerm {
  code: string;
  term: AcademicTerm;
  from: string;
  to: string;
  count: number;
}

export function groupScheduleTerms(sessions: ClassScheduleEvent[]): ScheduleTerm[] {
  const terms = new Map<string, ScheduleTerm>();
  for (const { validFrom, validTo } of sessions) {
    const term = academicTermOf(validFrom);
    const code = termCode(term);
    const group = terms.get(code);
    if (!group) {
      terms.set(code, { code, term, from: validFrom, to: validTo, count: 1 });
    } else {
      if (validFrom < group.from) group.from = validFrom;
      if (validTo > group.to) group.to = validTo;
      group.count++;
    }
  }
  return [...terms.values()].sort((a, b) => b.from.localeCompare(a.from));
}

export interface QldtImportResult {
  ok: boolean;
  message: string;
  inserted: number;
  skipped: number;
}

export function mapApiClassToEvent(item: ApiClassSession): ClassScheduleEvent {
  const palette = [
    "var(--sp-class)",
    "var(--sp-lab)",
    "var(--sp-self)",
    "var(--sp-personal)",
  ];
  // Băm mã môn để cùng một môn luôn giữ màu khi tải lại hoặc đổi tuần.
  let hash = 0;
  for (const char of item.subject_code) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return {
    id: `class-${item.id}`,
    courseCode: item.subject_code,
    courseName: item.subject_name,
    dayOfWeek: item.weekday,
    startPeriod: item.start_period,
    endPeriod: item.end_period,
    ...getPeriodTimeRange(item.start_period, item.end_period),
    room: item.room ?? "",
    lecturer: item.teacher ?? "",
    color: palette[hash % palette.length],
    eventType: "class",
    source: "class",
    repeatWeekly: true,
    validFrom: item.start_date,
    validTo: item.end_date,
  };
}

export async function fetchClassSchedule(
  params: { from?: string; to?: string } = {},
): Promise<ClassScheduleEvent[]> {
  const query = new URLSearchParams();
  if (params.from) query.set("from", params.from);
  if (params.to) query.set("to", params.to);
  const response = await apiFetch<{
    ok: boolean;
    message?: string;
    sessions: ApiClassSession[];
  }>(`/schedule${query.size ? `?${query}` : ""}`);
  if (!response?.ok || !Array.isArray(response.sessions)) {
    throw new Error(response?.message || "Không thể tải lịch học đã nhập. Vui lòng thử lại.");
  }
  return response.sessions.map(mapApiClassToEvent);
}

export async function importClassSchedule(content: string): Promise<QldtImportResult> {
  const response = await apiFetch<QldtImportResult>("/schedule/import", {
    method: "POST",
    body: { content },
  });
  if (!response?.ok) {
    throw new Error(response?.message || "Không thể nhập lịch học. Vui lòng thử lại.");
  }
  return response;
}

export async function deleteClassSchedule(range?: { from: string; to: string }): Promise<void> {
  const query = range
    ? `?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`
    : "";
  const response = await apiFetch<{
    ok: boolean;
    message?: string;
    deleted: number;
  }>(`/schedule${query}`, { method: "DELETE" });
  if (!response?.ok) {
    throw new Error(response?.message || "Không thể xóa lịch đã nhập. Vui lòng thử lại.");
  }
}
