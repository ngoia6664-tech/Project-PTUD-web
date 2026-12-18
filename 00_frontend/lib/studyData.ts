import type { CalendarEvent, ClassScheduleEvent } from "@/lib/classScheduleApi";

/**
 * Các hàm thuần (không gọi API, không đọc giờ hệ thống) cho trang Tổng quan và Học tập.
 * Ngày luôn là chuỗi YYYY-MM-DD, so sánh trực tiếp được; thứ theo kiểu qldt: 2..7, 8 = Chủ nhật.
 */

const DAY_MS = 86_400_000;

export const WEEKDAY_LABELS: Record<number, string> = {
  2: "Thứ Hai",
  3: "Thứ Ba",
  4: "Thứ Tư",
  5: "Thứ Năm",
  6: "Thứ Sáu",
  7: "Thứ Bảy",
  8: "Chủ nhật",
};

/** Date -> "YYYY-MM-DD" theo giờ máy (không đổi sang UTC). */
export function toYmd(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

/** "2026-09-07" -> "07/09/2026". */
export function formatDmy(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  return `${d}/${m}/${y}`;
}

/** Thứ kiểu qldt của một ngày: Thứ Hai = 2 ... Chủ nhật = 8. */
export function weekdayOf(date: Date): number {
  return date.getDay() === 0 ? 8 : date.getDay() + 1;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

// Số ngày kể từ mốc cố định, dùng UTC để không lệch giờ mùa hè.
function dayNumber(ymd: string): number {
  const [y, m, d] = ymd.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / DAY_MS);
}

/** Các buổi có hiệu lực vào ngày `date`, xếp theo giờ bắt đầu. */
export function eventsOnDate(events: CalendarEvent[], date: Date): CalendarEvent[] {
  const ymd = toYmd(date);
  const dow = weekdayOf(date);
  return events
    .filter((ev) => ev.dayOfWeek === dow && ev.validFrom <= ymd && ymd <= ev.validTo)
    .sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime));
}

export interface NextClass {
  ev: CalendarEvent;
  date: Date; // ngày diễn ra buổi này
  dayOffset: number; // 0 = hôm nay
  ongoing: boolean; // đang diễn ra
  minutesUntil: number; // phút từ bây giờ tới giờ bắt đầu (<= 0 nếu đang học)
}

/**
 * Ca tiếp theo: hôm nay còn ca (chưa hết giờ) thì lấy ca đó, nếu không thì ca sớm nhất
 * của các ngày kế tiếp, tối đa 7 ngày tới. Không có thì trả null.
 */
export function pickNextClass(events: CalendarEvent[], now: Date): NextClass | null {
  const nowMin = now.getHours() * 60 + now.getMinutes();
  for (let offset = 0; offset <= 7; offset++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    const list = eventsOnDate(events, date);
    const ev = offset === 0 ? list.find((e) => toMinutes(e.endTime) > nowMin) : list[0];
    if (ev) {
      const start = toMinutes(ev.startTime);
      return {
        ev,
        date,
        dayOffset: offset,
        ongoing: offset === 0 && start <= nowMin,
        minutesUntil: offset * 1440 + start - nowMin,
      };
    }
  }
  return null;
}

/** Khoảng ngày nhỏ nhất – lớn nhất của các buổi; null nếu rỗng. */
export function dateRange(
  events: { validFrom: string; validTo: string }[],
): { from: string; to: string } | null {
  if (events.length === 0) return null;
  let from = events[0].validFrom;
  let to = events[0].validTo;
  for (const ev of events) {
    if (ev.validFrom < from) from = ev.validFrom;
    if (ev.validTo > to) to = ev.validTo;
  }
  return { from, to };
}

/** % thời gian đã qua từ `from` tới `to` tại ngày `today`: chưa bắt đầu = 0, đã xong = 100. */
export function courseProgress(from: string, to: string, today: string): number {
  if (today >= to) return 100;
  if (today <= from) return 0;
  const pct = ((dayNumber(today) - dayNumber(from)) / (dayNumber(to) - dayNumber(from))) * 100;
  return Math.min(100, Math.max(0, Math.round(pct)));
}

export interface StudyCourse {
  key: string; // mã môn, không có thì tên môn
  code: string;
  name: string;
  credits: number | null; // null: không thấy trong chương trình đào tạo
  sessionsPerWeek: number;
  rooms: string[];
  lecturers: string[];
  from: string;
  to: string;
  progress: number;
}

/**
 * Môn đang học = các môn khác nhau trong lịch nhập có buổi hiệu lực vào `today`.
 * Gộp theo mã môn (không có mã thì theo tên); tiến độ tính trên toàn bộ buổi của môn.
 * `creditsByCode`: mã môn (in hoa) -> tín chỉ lấy từ chương trình đào tạo.
 */
export function buildCurrentCourses(
  classes: ClassScheduleEvent[],
  today: string,
  creditsByCode: Map<string, number>,
): StudyCourse[] {
  const groups = new Map<string, ClassScheduleEvent[]>();
  for (const ev of classes) {
    const key = ev.courseCode.trim() || ev.courseName.trim();
    groups.set(key, [...(groups.get(key) ?? []), ev]);
  }
  const unique = (values: string[]) => [...new Set(values.map((v) => v.trim()).filter(Boolean))];

  const result: StudyCourse[] = [];
  for (const [key, list] of groups) {
    const active = list.filter((ev) => ev.validFrom <= today && today <= ev.validTo);
    if (active.length === 0) continue;
    const range = dateRange(list)!;
    result.push({
      key,
      code: list[0].courseCode.trim(),
      name: list[0].courseName.trim(),
      credits: creditsByCode.get(key.toUpperCase()) ?? null,
      sessionsPerWeek: active.length,
      rooms: unique(active.map((ev) => ev.room)),
      lecturers: unique(active.map((ev) => ev.lecturer)),
      from: range.from,
      to: range.to,
      progress: courseProgress(range.from, range.to, today),
    });
  }
  return result.sort((a, b) => a.name.localeCompare(b.name, "vi"));
}
