"use client";

import { foxyReact } from "@/lib/foxyReact";
import { useState, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  Calendar,
  CalendarDays,
  Info,
  List,
  Plus,
} from "lucide-react";
import ScheduleHero, { getScheduleWeekDays } from "@/components/dashboard/ScheduleHero";
import ScheduleWeekGrid from "@/components/dashboard/ScheduleWeekGrid";
import ScheduleDayList from "@/components/dashboard/ScheduleDayList";
import ScheduleEventForm from "@/components/dashboard/ScheduleEventForm";
import BottomSheet from "@/components/ui/BottomSheet";
import FloatingActionButton from "@/components/ui/FloatingActionButton";
import ScrollTopButton from "@/components/ui/ScrollTopButton";
import {
  DataSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/ui/DataStates";
import KmaSegmentedTabs from "@/components/ui/KmaSegmentedTabs";
import KmaSelect from "@/components/ui/KmaSelect";
import { useDemoState } from "@/components/ui/useDemoState";
import {
  MOCK_OVERVIEW_RESPONSE,
  MOCK_SCHEDULE_RESPONSE,
  WEEK_DAYS,
  type ScheduleEvent,
  type WeekDay,
} from "@/lib/mock/dashboard";
import { MOCK_ADMIN_NOTICES_RESPONSE } from "@/lib/mock/admin";
import "@/components/dashboard/schedule-pixel.css";

/**
 * Trang Lịch học (/dashboard/schedule) theo đặc tả A3:
 * - Bảng giờ sắp tới + điều hướng tuần + nút "+ Thêm buổi học"
 * - Thanh chọn học kỳ, chế độ Tuần / Ngày, Tuần trước / Hôm nay / Tuần sau
 * - Dải thông báo nghỉ / dạy bù
 * - Lưới tuần + Cột phải (Tuần này + Form thêm/sửa + Cảnh báo trùng giờ)
 * - Hỗ trợ ?demo=loading|empty|error.
 */

function subscribeToClock(onChange: () => void) {
  const timer = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(timer);
}

function getCurrentMinute() {
  return Math.floor(Date.now() / 60_000);
}

function subscribeToMobileViewport(onChange: () => void) {
  const viewport = window.matchMedia("(max-width: 767px)");
  viewport.addEventListener("change", onChange);
  return () => viewport.removeEventListener("change", onChange);
}
const getMobileViewport = () => window.matchMedia("(max-width: 767px)").matches;

function findConflicts(events: ScheduleEvent[]): {
  conflictIds: Set<string>;
  messages: string[];
} {
  const conflictIds = new Set<string>();
  const messages: string[] = [];

  for (let i = 0; i < events.length; i++) {
    for (let j = i + 1; j < events.length; j++) {
      const a = events[i];
      const b = events[j];
      if (a.dayOfWeek !== b.dayOfWeek) continue;
      if (a.startPeriod <= b.endPeriod && a.endPeriod >= b.startPeriod) {
        conflictIds.add(a.id);
        conflictIds.add(b.id);
        const dayName =
          WEEK_DAYS.find((d) => d.day === a.dayOfWeek)?.label ?? "";
        messages.push(
          `${dayName}: "${a.courseName}" (${a.startTime}–${a.endTime}) trùng giờ với "${b.courseName}".`,
        );
      }
    }
  }
  return { conflictIds, messages };
}

export default function DashboardSchedulePage() {
  const { demoMode, retryDemo } = useDemoState();
  const [events, setEvents] = useState<ScheduleEvent[]>(
    MOCK_SCHEDULE_RESPONSE.data,
  );
  const [selectedViewMode, setViewMode] = useState<"week" | "day" | null>(null);
  const [semester, setSemester] = useState("current");
  const [selectedDay, setSelectedDay] = useState<WeekDay>(2);
  const [weekNumber, setWeekNumber] = useState(12);
  const [editingEvent, setEditingEvent] = useState<ScheduleEvent | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const isMobile = useSyncExternalStore(subscribeToMobileViewport, getMobileViewport, () => false);
  const viewMode = selectedViewMode ?? (isMobile ? "day" : "week");
  const currentMinute = useSyncExternalStore<number | null>(
    subscribeToClock,
    getCurrentMinute,
    () => null,
  );
  const now = currentMinute === null ? null : new Date(currentMinute * 60_000);
  // Ngày phụ thuộc đồng hồ/múi giờ: chỉ hiển thị sau khi mount để SSR và client khớp nhau.
  const weekDays = getScheduleWeekDays(weekNumber).map((d) => (now ? d : { ...d, dateHint: "--/--" }));
  const weekRange = `${weekDays[0].dateHint} – ${weekDays[weekDays.length - 1].dateHint}`;
  const today = now
    ? weekDays.find((day) => day.date.toDateString() === now.toDateString())?.day
    : undefined;

  const { conflictIds, messages } = findConflicts(events);
  const classNotice = MOCK_ADMIN_NOTICES_RESPONSE.data[0];

  function focusEventForm() {
    setEditingEvent(null);
    if (isMobile) {
      setFormOpen(true);
      return;
    }
    const input = document.getElementById("schedule-event-title");
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    input?.scrollIntoView({
      behavior: prefersReduced ? "auto" : "smooth",
      block: "center",
    });
    input?.focus();
  }

  function handleSaveEvent(saved: ScheduleEvent) {
    setEvents((prev) => {
      const exists = prev.some((item) => item.id === saved.id);
      if (exists) {
        return prev.map((item) => (item.id === saved.id ? saved : item));
      }
      return [...prev, saved];
    });
    foxyReact("success", editingEvent ? "Đã cập nhật sự kiện!" : "Đã thêm sự kiện!");
    setEditingEvent(null);
    setFormOpen(false);
  }

  function handleEdit(ev: ScheduleEvent) {
    if (ev.source !== "personal") return;
    setEditingEvent(ev);
    if (isMobile) setFormOpen(true);
  }

  function handleDelete(id: string) {
    setEvents((prev) => prev.filter((item) => item.id !== id));
    foxyReact("success", "Đã xóa sự kiện.");
    if (editingEvent?.id === id) setEditingEvent(null);
  }

  const eventForm = (
    <ScheduleEventForm
      weekDays={weekDays}
      key={editingEvent?.id ?? "create"}
      initialEvent={editingEvent}
      existingEvents={events}
      onSubmit={handleSaveEvent}
      onCancelEdit={() => { setEditingEvent(null); setFormOpen(false); }}
    />
  );

  return (
      <main className="dash-main pg-schedule">
        <div className="dash-stack">
          <ScheduleHero
            events={demoMode === "empty" || demoMode === "error" || demoMode === "loading" ? [] : events}
            weekNumber={weekNumber}
            weekRange={weekRange}
            onPreviousWeek={() => setWeekNumber((w) => Math.max(1, w - 1))}
            onNextWeek={() => setWeekNumber((w) => Math.min(20, w + 1))}
            onToday={() => {
              setWeekNumber(12);
              setSelectedDay(2);
            }}
          />
          {/* Dải thông báo nghỉ / dạy bù / đổi phòng (đặc tả A3) */}
          {classNotice && now && (
            <div
              role="note"
              className="sp-notice"
            >
              <Info size={17} />
              <span>
                <strong>Thông báo lớp {classNotice.classCode}:</strong>{" "}
                {classNotice.courseName} ({classNotice.effectiveDate}) —{" "}
                {classNotice.content}
              </span>
            </div>
          )}

          {/* Học kỳ, chế độ xem và thêm sự kiện; điều hướng tuần nằm trong hero. */}
          <div className="dash-schedule-controls">
            <div className="dash-chip-group" onKeyDown={(event) => {
              if (!(event.target instanceof HTMLElement) || !event.target.closest('[role="tab"]')) return;
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
              const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
              const index = tabs.indexOf(event.target.closest<HTMLButtonElement>('[role="tab"]')!);
              const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1
                : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
              event.preventDefault();
              tabs[next]?.focus();
              tabs[next]?.click();
            }}>
              <KmaSelect className="sp-semester" ariaLabel="Chọn học kỳ"
                value={semester} onChange={setSemester}
                options={[
                  { value: "current", label: MOCK_OVERVIEW_RESPONSE.data.currentSemester },
                  { value: "hk2-2526", label: "Học kỳ 2 (2025 – 2026)" },
                ]} />

              <KmaSegmentedTabs
                ariaLabel="Chọn chế độ xem thời khóa biểu"
                value={viewMode}
                onChange={setViewMode}
                options={[
                  {
                    value: "week",
                    label: "Theo tuần",
                    icon: <CalendarDays size={15} />,
                  },
                  {
                    value: "day",
                    label: "Theo ngày",
                    icon: <List size={15} />,
                  },
                ]}
              />
            </div>

            <button
              type="button"
              className="dash-btn dash-btn--primary dash-btn--sm sp-desktop-add"
              onClick={focusEventForm}
            >
              <Plus size={15} />
              Thêm buổi học
            </button>
          </div>

          {demoMode === "loading" ? (
            <DataSkeleton variant="schedule" count={4} />
          ) : demoMode === "error" ? (
            <ErrorState
              title="Không thể tải thời khóa biểu"
              message="Không thể đồng bộ lịch học từ cổng đào tạo. Vui lòng thử lại."
              onRetry={retryDemo}
            />
          ) : demoMode === "empty" ? (
            <EmptyState
              title="Tuần này chưa có buổi học"
              description="Bạn có thể thêm buổi tự học cá nhân hoặc chuyển sang tuần học khác."
              actionLabel="Xem lại lịch mặc định"
              onAction={retryDemo}
            />
          ) : (
            <div className="dash-schedule-layout">
              <section className="dash-card sp-calendar">
                <div className="dash-card-head" style={{ flexWrap: "wrap" }}>
                  <h2 className="dash-card-title">
                    <Calendar size={19} />
                    Thời khóa biểu tuần {weekNumber}
                  </h2>
                  <span className="sp-date-range">
                    {weekRange}
                  </span>

                  <div className="dash-legend-row">
                    <span className="dash-legend-item">
                      <span className="dash-legend-dot sp-type-class" />
                      Học trên lớp
                    </span>
                    <span className="dash-legend-item">
                      <span className="dash-legend-dot sp-type-lab" />
                      Thực hành
                    </span>
                    <span className="dash-legend-item">
                      <span className="dash-legend-dot sp-type-self" />
                      Tự học
                    </span>
                    <span className="dash-legend-item">
                      <span className="dash-legend-dot sp-type-personal" />
                      Sự kiện cá nhân
                    </span>
                  </div>
                </div>

                {isMobile && (
                  <p className="sp-mobile-week-total">Tuần này: {events.filter((event) => weekDays.some((day) => day.day === event.dayOfWeek)).length} buổi</p>
                )}

                {isMobile && viewMode === "week" ? (
                  <div className="sp-mobile-week-groups">
                    {weekDays.map((day) => (
                      <section key={day.day} className={`sp-week-day-group${day.day === today ? " sp-week-day-group--today" : ""}`}
                        aria-labelledby={`schedule-day-${day.day}`} aria-current={day.day === today ? "date" : undefined}>
                        <h3 id={`schedule-day-${day.day}`}>{day.label} ({day.dateHint}){day.day === today && <span>Hôm nay</span>}</h3>
                        <ScheduleDayList weekDays={weekDays} today={today} selectedDay={day.day}
                          showDayPicker={false} onSelectDay={setSelectedDay} events={events}
                          conflictIds={conflictIds} onEdit={handleEdit} onDelete={handleDelete} />
                      </section>
                    ))}
                  </div>
                ) : viewMode === "week" ? (
                  <ScheduleWeekGrid
                    weekDays={weekDays}
                    today={today}
                    currentMinutes={now ? now.getHours() * 60 + now.getMinutes() : undefined}
                    events={events}
                    conflictIds={conflictIds}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                  />
                ) : (
                  <ScheduleDayList
                    mobileDayPicker={isMobile}
                    weekDays={weekDays}
                    today={today}
                    selectedDay={selectedDay}
                    onSelectDay={setSelectedDay}
                    events={events}
                    conflictIds={conflictIds}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                  />
                )}
              </section>

              <aside className="dash-stack sp-sidebar">
                {!isMobile && <section className="dash-card sp-upcoming">
                  <div className="dash-card-head">
                    <h3 className="dash-card-title">
                      <CalendarDays size={18} />
                      Tuần này
                    </h3>
                  </div>
                  <ul className="sp-week-list">
                    {weekDays.map((d) => {
                      const dayEvents = events.filter((ev) => ev.dayOfWeek === d.day);
                      const kinds = [...new Set(dayEvents.map((ev) => ev.eventType))];
                      return (
                        <li key={d.day}>
                          <button
                            type="button"
                            className={`sp-week-row${d.day === today ? " sp-week-row--today" : ""}`}
                            aria-current={d.day === today ? "date" : undefined}
                            onClick={() => { setViewMode("day"); setSelectedDay(d.day); }}
                          >
                            <span className="sp-week-day">{d.short}</span>
                            <span className="sp-week-date">{d.dateHint}</span>
                            <span className="sp-week-dots" aria-hidden="true">
                              {kinds.map((k) => <span key={k} className={`dash-legend-dot sp-type-${k}`} />)}
                            </span>
                            <span className="sp-week-count">
                              {dayEvents.length ? `${dayEvents.length} buổi` : "Trống"}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>}

                {!isMobile && eventForm}

                {messages.length > 0 && (
                  <section className="dash-conflict-card" role="alert">
                    <div className="sp-conflict-heading">
                      <AlertTriangle size={18} />
                      <strong>Cảnh báo xung đột lịch học</strong>
                    </div>
                    {messages.map((msg) => (
                      <p key={msg}>
                        {msg}
                      </p>
                    ))}
                  </section>
                )}
              </aside>
            </div>
          )}
        </div>
        <FloatingActionButton label="Thêm buổi học" onClick={focusEventForm} />
        <ScrollTopButton />
        {isMobile && (
          <BottomSheet open={formOpen} onClose={() => setFormOpen(false)} title={editingEvent ? "Sửa buổi học" : "Thêm buổi học"}>
            {eventForm}
          </BottomSheet>
        )}
        <style jsx>{`
          @media (max-width: 767px) {
            .pg-schedule .dash-schedule-controls { order: -1; }
            .pg-schedule > .dash-stack > :global(.sh-hero) { order: -2; }
            .pg-schedule .sp-desktop-add { display: none; }
            .pg-schedule .dash-schedule-controls > .dash-chip-group { display: flex; flex-wrap: wrap; width: 100%; gap: 10px; }
            .pg-schedule .dash-schedule-controls :global(.sp-semester) { width: 100%; }
            .pg-schedule .dash-schedule-controls :global(.kma-seg-tabs) { display: flex; width: 100%; min-height: 44px; }
            .pg-schedule .dash-schedule-controls :global(.kma-seg-btn) { flex: 1; min-height: 44px; justify-content: center; font-size: 14px; }
            .pg-schedule .dash-schedule-layout { display: flex; flex-direction: column; gap: 12px; }
            .pg-schedule .sp-sidebar { display: contents; }
            .pg-schedule .sp-mobile-week-total { margin: 0 0 12px; color: var(--text-sub); font: 400 12px / 1.5 var(--font-sans); }
            .pg-schedule .sp-mobile-week-groups { display: grid; gap: 14px; }
            .pg-schedule .sp-week-day-group { min-width: 0; padding: 10px; border: 1.5px solid var(--border-soft); border-radius: 8px; background: var(--bg-card); }
            .pg-schedule .sp-week-day-group--today { border: 2px solid var(--gold); }
            .pg-schedule .sp-week-day-group h3 { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin: 0 0 10px; color: var(--text-main); font: 700 16px / 1.5 var(--font-serif); }
            .pg-schedule .sp-week-day-group h3 > span { padding: 2px 6px; border: 1.5px solid var(--gold); border-radius: 4px; background: var(--bg-sub); color: var(--text-main); font: 600 12px / 1.5 var(--font-sans); }
            .pg-schedule .sp-calendar { width: 100%; box-sizing: border-box; padding: 12px; }
            .pg-schedule .sp-calendar > .dash-card-head { gap: 8px; }
          }
        `}</style>
      </main>
  );
}
