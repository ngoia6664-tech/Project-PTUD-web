"use client";

import { CalendarRange, Clock, Lock, MapPin, Pencil, Repeat, StickyNote, Trash2 } from "lucide-react";
import { WEEK_DAYS } from "@/lib/mock/dashboard";
import { formatYmdToDmy, type ScheduleItemEvent } from "@/lib/scheduleApi";
import type { CalendarDay, CalendarEvent, ClassWeekDay } from "@/lib/classScheduleApi";
import KmaSelect from "@/components/ui/KmaSelect";

/**
 * Lịch từng ngày, hỗ trợ cả lịch lớp cuối tuần và sự kiện cá nhân.
 */

interface ScheduleDayListProps {
  weekDays?: CalendarDay[];
  today?: ClassWeekDay;
  selectedDay: ClassWeekDay;
  onSelectDay: (day: ClassWeekDay) => void;
  events: CalendarEvent[];
  conflictIds: Set<string>;
  makeupEventIds?: Set<string>;
  deletingId?: string | null;
  onEdit: (event: ScheduleItemEvent) => void;
  onDelete: (id: string) => void;
  mobileDayPicker?: boolean;
  showDayPicker?: boolean;
}

export default function ScheduleDayList({
  weekDays = WEEK_DAYS,
  today,
  selectedDay,
  onSelectDay,
  events,
  conflictIds,
  makeupEventIds,
  deletingId,
  onEdit,
  onDelete,
  mobileDayPicker = false,
  showDayPicker = true,
}: ScheduleDayListProps) {
  const dayEvents = events
    .filter((ev) => ev.dayOfWeek === selectedDay)
    .sort((a, b) => a.startPeriod - b.startPeriod);

  const activeDay = weekDays.find((d) => d.day === selectedDay) ?? weekDays[0];

  return (
    <div className="sp-day-view">
      {showDayPicker && (mobileDayPicker ? (
        <KmaSelect value={String(selectedDay)} ariaLabel="Chọn ngày học"
          onChange={(value) => onSelectDay(Number(value) as ClassWeekDay)}
          options={weekDays.map((day) => ({
            value: String(day.day),
            label: `${day.label} (${day.dateHint})${day.day === today ? " · Hôm nay" : ""}`,
            current: day.day === today,
          }))} />
      ) : <div className="dash-chip-group" role="tablist" aria-label="Chọn thứ trong tuần">
        {weekDays.map((item) => (
          <button
            key={item.day}
            type="button"
            role="tab"
            aria-selected={selectedDay === item.day}
            className={`dash-chip ${selectedDay === item.day ? "dash-chip--active" : ""} ${item.day === today ? "sp-today" : ""}`}
            aria-current={item.day === today ? "date" : undefined}
            onClick={() => onSelectDay(item.day)}
          >
            {item.label} ({item.dateHint})
            {item.day === today && <span className="sp-today-label">HÔM NAY</span>}
          </button>
        ))}
      </div>)}

      {dayEvents.length === 0 ? (
        <div className="dash-state-box">
          <strong>
            {activeDay.label} chưa có buổi học nào
          </strong>
          <p style={{ margin: 0 }}>
            <span className="sp-desktop-empty-hint">Bạn có thể thêm buổi tự học hoặc sự kiện cá nhân ở khung bên phải.</span>
            <span className="sp-mobile-empty-hint">Bạn có thể dùng nút Thêm buổi học để thêm buổi tự học hoặc sự kiện cá nhân.</span>
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {dayEvents.map((ev) => {
            const isConflict = conflictIds.has(ev.id);
            return (
              <article
                key={ev.id}
                className={`dash-slot-card dash-slot-card--${ev.eventType} ${
                  isConflict ? "dash-slot-card--conflict" : ""
                }`}
                style={{ padding: 14, gap: 6, background: ev.color }}
              >
                <div className="dash-slot-code" style={{ fontSize: "0.9rem" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span className="dash-badge dash-badge--crimson-soft">
                      {ev.courseCode}
                    </span>
                    {ev.source === "class" ? (
                      <span className="dash-badge">
                        <Lock size={11} />
                        Lịch lớp (chỉ xem)
                      </span>
                    ) : (
                      ev.validFrom &&
                      ev.validTo && (
                        <span className="dash-badge">
                          <CalendarRange size={11} />
                          {formatYmdToDmy(ev.validFrom)} – {formatYmdToDmy(ev.validTo)}
                        </span>
                      )
                    )}
                    {ev.repeatWeekly && (
                      <span className="dash-badge dash-badge--jade">
                        <Repeat size={11} />
                        Lặp hàng tuần
                      </span>
                    )}
                    {isConflict && (
                      <span className="dash-badge dash-badge--crimson">Trùng giờ</span>
                    )}
                    {makeupEventIds?.has(ev.id) && (
                      <span className="sp-makeup-chip">DẠY BÙ</span>
                    )}
                  </div>

                  {ev.source === "personal" && (
                    <div className="sp-day-actions" style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        className="dash-btn dash-btn--sm"
                        onClick={() => { if ("apiId" in ev) onEdit(ev); }}
                        aria-label={`Sửa ${ev.courseName}`}
                        title="Sửa buổi học"
                      >
                        <Pencil size={13} aria-hidden="true" />
                        <span>Sửa</span>
                      </button>
                      <button
                        type="button"
                        className="dash-btn dash-btn--sm dash-btn--danger"
                        onClick={() => onDelete(ev.id)}
                        disabled={deletingId === ev.id}
                        aria-label={`Xóa ${ev.courseName}`}
                        title="Xóa buổi học"
                      >
                        <Trash2 size={13} aria-hidden="true" />
                        <span>{deletingId === ev.id ? "Đang xóa..." : "Xóa"}</span>
                      </button>
                    </div>
                  )}
                </div>

                <strong style={{ fontSize: "1rem" }}>{ev.courseName}</strong>
                {ev.lecturer && <span>{ev.lecturer}</span>}

                <div className="dash-next-meta">
                  <span className="sp-time">
                    <Clock size={14} />
                    Tiết {ev.startPeriod}–{ev.endPeriod} ({ev.startTime} – {ev.endTime})
                  </span>
                  {ev.room && (
                    <span>
                      <MapPin size={14} />
                      {ev.room}
                    </span>
                  )}
                  {ev.note && (
                    <span>
                      <StickyNote size={14} />
                      {ev.note}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      <style jsx>{`
        .sp-mobile-empty-hint { display: none; }
        @media (max-width: 767px) {
          .sp-desktop-empty-hint { display: none; }
          .sp-mobile-empty-hint { display: inline; }
          :global(.pg-schedule) .sp-day-view .dash-slot-code { gap: 8px; }
          :global(.pg-schedule) .sp-day-view .dash-slot-code > :first-child { min-width: 0; flex: 1; }
          :global(.pg-schedule) .sp-day-view .dash-badge { font-size: 12px; }
          :global(.pg-schedule) .sp-day-actions { flex: none; }
          :global(.pg-schedule) .sp-day-actions .dash-btn { flex: 0 0 40px; width: 40px; height: 40px; min-height: 40px; padding: 0; }
          :global(.pg-schedule) .sp-day-actions .dash-btn > span { display: none; }
          :global(.pg-schedule) .sp-day-actions .dash-btn > :global(svg) { width: 16px; height: 16px; flex: none; }
          :global(.pg-schedule) .sp-day-view .dash-next-meta { flex-wrap: wrap; }
        }
      `}</style>
    </div>
  );
}
