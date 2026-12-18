"use client";

import {
  Clock,
  Lock,
  MapPin,
  Pencil,
  Repeat,
  Trash2,
} from "lucide-react";
import {
  KMA_SHIFT_ROWS,
  WEEK_DAYS,
} from "@/lib/mock/dashboard";
import type { ScheduleItemEvent } from "@/lib/scheduleApi";
import type { CalendarDay, CalendarEvent, ClassWeekDay } from "@/lib/classScheduleApi";

const ACTIVE_SHIFT_ROWS = KMA_SHIFT_ROWS;

/**
 * Lưới tuần có thể thêm cột cuối tuần và đủ 5 ca, kể cả tiết 13–15.
 * Phân biệt rõ 4 nhóm màu (Học trên lớp / Thực hành / Tự học / Sự kiện cá nhân)
 * và phân quyền: lịch lớp chỉ xem, lịch tự thêm cho phép sửa/xóa.
 * Trên điện thoại tự chuyển thành danh sách theo từng ngày.
 */

interface ScheduleWeekGridProps {
  weekDays?: CalendarDay[];
  today?: ClassWeekDay;
  highlightedDay?: ClassWeekDay;
  currentMinutes?: number;
  events: CalendarEvent[];
  conflictIds: Set<string>;
  makeupEventIds?: Set<string>;
  deletingId?: string | null;
  onEdit: (event: ScheduleItemEvent) => void;
  onDelete: (id: string) => void;
}

export default function ScheduleWeekGrid({
  weekDays = WEEK_DAYS,
  today,
  highlightedDay,
  currentMinutes,
  events,
  conflictIds,
  makeupEventIds,
  deletingId,
  onEdit,
  onDelete,
}: ScheduleWeekGridProps) {
  return (
    <>
      {/* Bảng lưới tuần cho màn hình máy tính & tablet */}
      <div className="dash-timetable-wrap">
        <table className="dash-timetable" aria-label="Thời khóa biểu tuần">
          <thead>
            <tr>
              <th scope="col">Thời gian</th>
              {weekDays.map((day) => (
                <th
                  key={day.day}
                  id={`sp-day-col-${day.day}`}
                  scope="col"
                  className={`${day.day === today ? "sp-today" : ""} ${day.day === highlightedDay ? "is-highlighted" : ""}`.trim() || undefined}
                  aria-current={day.day === today ? "date" : undefined}
                >
                  {day.label}
                  <small>{day.dateHint}</small>
                  {day.day === today && <span className="sp-today-label">HÔM NAY</span>}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {ACTIVE_SHIFT_ROWS.map((shift, index) => {
              const [startHour, startMinute] = shift.start.split(":").map(Number);
              const [endHour, endMinute] = shift.end.split(":").map(Number);
              const start = startHour * 60 + startMinute;
              const end = endHour * 60 + endMinute;
              const nextShift = ACTIVE_SHIFT_ROWS[index + 1];
              const [nextHour, nextMinute] = (nextShift?.start ?? shift.end).split(":").map(Number);
              // Giờ nghỉ không có hàng riêng: giữ vạch ở mép ca trước.
              const nextStart = nextHour * 60 + nextMinute;
              const nowPosition =
                currentMinutes !== undefined && currentMinutes >= start && currentMinutes < nextStart
                  ? Math.min(100, ((currentMinutes - start) / (end - start)) * 100)
                  : null;

              return (
                <tr key={shift.id}>
                  <td className="dash-time-col">
                    <div>{shift.timeRange}</div>
                    <div className="sp-shift-label">
                      {shift.label}
                    </div>
                  </td>

                  {weekDays.map((day) => {
                    const cellEvents = events.filter(
                      (ev) =>
                        ev.dayOfWeek === day.day &&
                        ev.startPeriod <= shift.endPeriod &&
                        ev.endPeriod >= shift.startPeriod,
                  );

                  return (
                    <td
                      key={`${shift.id}-${day.day}`}
                      className={`${day.day === today ? "sp-today" : ""} ${day.day === highlightedDay ? "is-highlighted" : ""} ${cellEvents.length === 0 ? "sp-empty-cell" : ""}`.trim()}
                    >
                      {day.day === today && nowPosition !== null && currentMinutes !== undefined && (
                        <span
                          className="sp-now-line"
                          style={{ top: `${nowPosition}%` }}
                          role="img"
                          aria-label={`Bây giờ: ${String(Math.floor(currentMinutes / 60)).padStart(2, "0")}:${String(currentMinutes % 60).padStart(2, "0")}`}
                        >
                          <span className="sp-now-label" aria-hidden="true">Bây giờ</span>
                        </span>
                      )}
                      {cellEvents.length === 0 ? (
                        <div className="dash-empty-dash" aria-hidden="true" />
                      ) : (
                        cellEvents.map((ev) => {
                          const isConflict = conflictIds.has(ev.id);
                          return (
                            <div
                              key={ev.id}
                              style={{ background: ev.color }}
                              className={`dash-slot-card dash-slot-card--${ev.eventType} ${
                                isConflict ? "dash-slot-card--conflict" : ""
                              }`}
                            >
                              <div className="dash-slot-code">
                                <span>{ev.courseCode}</span>
                                {makeupEventIds?.has(ev.id) && (
                                  <span className="sp-makeup-chip">DẠY BÙ</span>
                                )}
                                <span className="dash-slot-actions">
                                  {ev.source === "class" ? (
                                    <span title="Lịch chung của lớp (chỉ xem)">
                                      <Lock size={11} />
                                    </span>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        className="dash-mini-icon-btn"
                                      onClick={() => { if ("apiId" in ev) onEdit(ev); }}
                                        aria-label={`Sửa ${ev.courseName}`}
                                        title="Sửa"
                                      >
                                        <Pencil size={11} />
                                      </button>
                                      <button
                                        type="button"
                                        className="dash-mini-icon-btn"
                                        onClick={() => onDelete(ev.id)}
                                        disabled={deletingId === ev.id}
                                        aria-label={`Xóa ${ev.courseName}`}
                                        title="Xóa"
                                      >
                                        <Trash2 size={11} />
                                      </button>
                                    </>
                                  )}
                                </span>
                              </div>

                              <strong style={{ lineHeight: 1.25 }}>
                                {ev.courseName}
                              </strong>
                              {ev.lecturer && <span>{ev.lecturer}</span>}

                              {ev.room && (
                                <span
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 4,
                                  }}
                                >
                                  <MapPin size={11} />
                                  {ev.room}
                                </span>
                              )}

                              <span
                                className="sp-time"
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 4,
                                }}
                              >
                                <Clock size={11} />
                                {ev.startTime} – {ev.endTime}
                                {ev.repeatWeekly && <Repeat size={10} />}
                              </span>

                              {ev.note && (
                                <span className="sp-note-line" title={ev.note}>
                                  {ev.note}
                                </span>
                              )}
                            </div>
                          );
                        })
                      )}
                    </td>
                  );
                })}
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Danh sách theo ngày khi mở trên điện thoại */}
      <div className="dash-week-mobile-list" aria-label="Lịch tuần dạng danh sách">
        {weekDays.map((day) => {
          const dayEvents = events
            .filter((ev) => ev.dayOfWeek === day.day)
            .sort((a, b) => a.startPeriod - b.startPeriod);

          return (
            <div
              key={day.day}
              className={`dash-card sp-mobile-day ${day.day === today ? "sp-today" : ""}`}
            >
              <div className="dash-card-head" style={{ marginBottom: 10 }}>
                <strong style={{ fontSize: "0.95rem" }}>
                  {day.label} ({day.dateHint})
                </strong>
                {day.day === today && <span className="sp-today-label">HÔM NAY</span>}
                <span className="dash-badge">{dayEvents.length} buổi</span>
              </div>

              {dayEvents.length === 0 ? (
                <p className="sp-empty-day">
                  Không có buổi học.
                </p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {dayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      style={{ background: ev.color }}
                      className={`dash-slot-card dash-slot-card--${ev.eventType} ${
                        conflictIds.has(ev.id) ? "dash-slot-card--conflict" : ""
                      }`}
                    >
                      <div className="dash-slot-code">
                        <span>
                          {ev.courseCode} — {ev.courseName}
                        </span>
                        {makeupEventIds?.has(ev.id) && (
                          <span className="sp-makeup-chip">DẠY BÙ</span>
                        )}
                        {ev.source === "personal" && (
                          <span className="dash-slot-actions">
                            <button
                              type="button"
                              className="dash-mini-icon-btn"
                              onClick={() => { if ("apiId" in ev) onEdit(ev); }}
                              aria-label={`Sửa ${ev.courseName}`}
                            >
                              <Pencil size={11} />
                            </button>
                            <button
                              type="button"
                              className="dash-mini-icon-btn"
                              onClick={() => onDelete(ev.id)}
                              disabled={deletingId === ev.id}
                              aria-label={`Xóa ${ev.courseName}`}
                            >
                              <Trash2 size={11} />
                            </button>
                          </span>
                        )}
                      </div>
                      <span>
                        {ev.startTime} – {ev.endTime}
                        {ev.room ? ` • ${ev.room}` : ""}
                        {ev.note ? ` • ${ev.note}` : ""}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
