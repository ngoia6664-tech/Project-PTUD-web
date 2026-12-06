"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  List,
  MapPin,
  Plus,
  Timer,
} from "lucide-react";
import { foxyReact } from "@/lib/foxyReact";
import { pickNextScheduleClass } from "@/components/dashboard/NextClassCard";
import StatsStrip, {
  type StatsStripItem,
} from "@/components/dashboard/StatsStrip";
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
 * Trang Lịch học (/dashboard/schedule) theo phong cách Neo-brutalism:
 * - Tiêu đề 1 dòng kèm Tuần trước / Hôm nay / Tuần sau + nhãn "Dữ liệu mẫu".
 * - Dải 4 số liệu dùng chung StatsStrip (Buổi tuần này, Giờ học, Ca tiếp theo, Trùng giờ).
 * - Thanh chọn học kỳ, Tuần/Ngày, chú giải 4 màu loại buổi, nút "+ Thêm buổi học".
 * - Dải 5 ngày T2–T6 phía trên lưới thay cho panel "Tuần này".
 * - Lưới tuần / Danh sách ngày + cột phải cố định >=1280px (Thẻ Ca tiếp theo + Form + Cảnh báo trùng).
 */

function subscribeToClock(onChange: () => void) {
  const timer = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(timer);
}

function getCurrentMinute() {
  return Math.floor(Date.now() / 60_000);
}

function makeMediaStore(query: string) {
  return {
    subscribe(onChange: () => void) {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    getSnapshot() {
      return window.matchMedia(query).matches;
    },
    getServerSnapshot() {
      return false;
    },
  };
}

const mobileStore = makeMediaStore("(max-width: 767px)");
const desktopSplitStore = makeMediaStore("(min-width: 1280px)");

function getScheduleWeekDays(weekNumber: number) {
  const [day, month] = WEEK_DAYS[0].dateHint.split("/").map(Number);
  const year = Number(MOCK_SCHEDULE_RESPONSE.fetchedAt.slice(0, 4));
  return WEEK_DAYS.map((item, index) => {
    const date = new Date(year, month - 1, day + (weekNumber - 12) * 7 + index);
    const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    return {
      ...item,
      date,
      iso,
      dateHint: `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`,
    };
  });
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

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
  const [highlightedDay, setHighlightedDay] = useState<WeekDay | undefined>(
    undefined,
  );
  const [weekNumber, setWeekNumber] = useState(12);
  const [editingEvent, setEditingEvent] = useState<ScheduleEvent | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const isMobile = useSyncExternalStore(
    mobileStore.subscribe,
    mobileStore.getSnapshot,
    mobileStore.getServerSnapshot,
  );
  const isDesktopSplit = useSyncExternalStore(
    desktopSplitStore.subscribe,
    desktopSplitStore.getSnapshot,
    desktopSplitStore.getServerSnapshot,
  );

  const viewMode = selectedViewMode ?? (isMobile ? "day" : "week");

  const currentMinute = useSyncExternalStore<number | null>(
    subscribeToClock,
    getCurrentMinute,
    () => null,
  );
  const now = useMemo(
    () => (currentMinute === null ? null : new Date(currentMinute * 60_000)),
    [currentMinute],
  );

  // Ngày phụ thuộc đồng hồ/múi giờ: chỉ hiển thị sau khi mount để SSR và client khớp nhau.
  const weekDays = useMemo(
    () =>
      getScheduleWeekDays(weekNumber).map((d) =>
        now ? d : { ...d, dateHint: "--/--" },
      ),
    [weekNumber, now],
  );

  const weekRange = `${weekDays[0].dateHint} – ${weekDays[weekDays.length - 1].dateHint}`;
  const today = now
    ? weekDays.find((day) => day.date.toDateString() === now.toDateString())?.day
    : undefined;

  const isLoading = demoMode === "loading";
  const isError = demoMode === "error";
  const isEmpty = demoMode === "empty";
  const activeEvents = useMemo(
    () => (isLoading || isError || isEmpty ? [] : events),
    [isLoading, isError, isEmpty, events],
  );

  const { conflictIds, messages } = useMemo(
    () => findConflicts(activeEvents),
    [activeEvents],
  );

  const classNotice = MOCK_ADMIN_NOTICES_RESPONSE.data[0];

  // Khớp buổi học tương ứng với thông báo dạy bù (nếu trùng môn & đúng ngày trong tuần)
  const makeupEventIds = useMemo(() => {
    const ids = new Set<string>();
    if (!classNotice || classNotice.noticeType !== "day-bu") return ids;
    const noticeCourse = classNotice.courseName.trim().toLowerCase();
    for (const ev of activeEvents) {
      const dayEntry = weekDays.find((d) => d.day === ev.dayOfWeek);
      if (
        dayEntry &&
        dayEntry.iso === classNotice.effectiveDate &&
        ev.courseName.trim().toLowerCase() === noticeCourse
      ) {
        ids.add(ev.id);
      }
    }
    return ids;
  }, [activeEvents, classNotice, weekDays]);

  const totalStudyStats = useMemo(() => {
    let mins = 0;
    let periods = 0;
    for (const ev of activeEvents) {
      const diff = parseMinutes(ev.endTime) - parseMinutes(ev.startTime);
      if (diff > 0) mins += diff;
      periods += Math.max(1, ev.endPeriod - ev.startPeriod + 1);
    }
    const hours = Math.round((mins / 60) * 10) / 10;
    return { hours, periods };
  }, [activeEvents]);

  const isCurrentWeek = weekNumber === 12;
  const nextClassPick = useMemo(
    () =>
      isCurrentWeek && now
        ? pickNextScheduleClass(activeEvents, now, null)
        : { ev: null, label: "", countdown: "", tone: "" as const },
    [activeEvents, isCurrentWeek, now],
  );

  const statsItems: StatsStripItem[] = [
    {
      id: "sessions",
      label: "Buổi tuần này",
      tag: `TUẦN ${weekNumber}`,
      value: isError ? "—" : activeEvents.length,
      sub: isError ? undefined : `${totalStudyStats.periods} tiết học`,
      icon: <CalendarDays size={14} strokeWidth={2.5} aria-hidden="true" />,
      tone: "c1",
    },
    {
      id: "hours",
      label: "Giờ học",
      tag: "TỔNG GIỜ",
      value: isError ? "—" : `${totalStudyStats.hours}g`,
      sub: isError ? undefined : "Tính theo giờ bắt đầu – kết thúc",
      icon: <Clock size={14} strokeWidth={2.5} aria-hidden="true" />,
      tone: "c4",
      tagAlt: true,
    },
    {
      id: "next",
      label: "Ca tiếp theo",
      tag: nextClassPick.tone === "live" ? "SẮP VÀO" : "KẾ TIẾP",
      value:
        isError || !now || !isCurrentWeek || !nextClassPick.ev
          ? "—"
          : nextClassPick.ev.startTime,
      sub:
        !isError && now && isCurrentWeek && nextClassPick.ev
          ? `${nextClassPick.countdown} · ${nextClassPick.ev.room}`
          : undefined,
      icon: <Timer size={14} strokeWidth={2.5} aria-hidden="true" />,
      tone: "c3",
    },
    {
      id: "conflicts",
      label: "Trùng giờ",
      tag: messages.length > 0 ? "CẦN XỬ LÝ" : "ỔN ĐỊNH",
      value: isError ? "—" : messages.length,
      sub:
        !isError && messages.length > 0
          ? `${messages.length} cặp buổi trùng giờ`
          : "Không có xung đột",
      icon: <AlertTriangle size={14} strokeWidth={2.5} aria-hidden="true" />,
      tone: !isError && messages.length > 0 ? "alert" : "c2",
      tagAlt: true,
    },
  ];

  function handleSelectDayTile(day: WeekDay) {
    setSelectedDay(day);
    setHighlightedDay(day);
    if (viewMode === "week" && !isMobile) {
      const col = document.getElementById(`sp-day-col-${day}`);
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      col?.scrollIntoView({
        inline: "nearest",
        block: "nearest",
        behavior: reduced ? "auto" : "smooth",
      });
    }
  }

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
    foxyReact(
      "success",
      editingEvent ? "Đã cập nhật sự kiện!" : "Đã thêm sự kiện!",
    );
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
      onCancelEdit={() => {
        setEditingEvent(null);
        setFormOpen(false);
      }}
    />
  );

  const nextClassCard = (
    <section
      className={`sp-next-card ${!isDesktopSplit ? "sp-next-card--inline" : ""}`}
      aria-label="Ca học tiếp theo"
    >
      <div className="sp-next-head">
        <span className="sp-next-badge">CA TIẾP THEO</span>
        {nextClassPick.countdown && (
          <span
            className={`sp-next-countdown ${nextClassPick.tone === "live" ? "is-live" : ""}`}
          >
            {nextClassPick.countdown}
          </span>
        )}
      </div>

      {!now || !isCurrentWeek || !nextClassPick.ev ? (
        <p className="sp-next-empty">
          {!now
            ? "Đang cập nhật thời gian…"
            : !isCurrentWeek
              ? `Đang xem Tuần ${weekNumber} (quay lại Tuần 12 để xem ca sắp tới).`
              : "Không còn ca học nào sắp tới trong tuần."}
        </p>
      ) : (
        <div className="sp-next-body">
          <strong className="sp-next-course">{nextClassPick.ev.courseName}</strong>
          <div className="sp-next-meta">
            <span>
              <Clock size={13} aria-hidden="true" />
              {nextClassPick.ev.startTime} – {nextClassPick.ev.endTime}
            </span>
            <span>
              <MapPin size={13} aria-hidden="true" />
              {nextClassPick.ev.room}
            </span>
          </div>
        </div>
      )}
    </section>
  );

  return (
    <main className="dash-main pg-schedule">
      <div className="sp-stack">
        {/* Tiêu đề 1 dòng thay thế ScheduleHero */}
        <header className="sp-header">
          <div className="sp-header-left">
            <h1 className="dash-title-plate">
              <span className="dash-title-plate-ico" aria-hidden="true">
                <CalendarDays size={20} strokeWidth={2.4} />
              </span>
              <span className="dash-title-plate-text">Lịch học</span>
            </h1>
            <span className="sp-header-sep" aria-hidden="true">·</span>
            <span className="sp-header-week">
              Tuần {weekNumber} · {weekRange}
            </span>
            <span className="sp-sample-chip">Dữ liệu mẫu</span>
          </div>

          <div className="sp-week-nav" role="group" aria-label="Điều hướng tuần học">
            <button
              type="button"
              className="sp-nav-btn"
              onClick={() => setWeekNumber((w) => Math.max(1, w - 1))}
              disabled={weekNumber <= 1}
            >
              <ChevronLeft size={15} strokeWidth={2.6} aria-hidden="true" />
              <span>Tuần trước</span>
            </button>
            <button
              type="button"
              className="sp-nav-btn sp-nav-btn--today"
              onClick={() => {
                setWeekNumber(12);
                setSelectedDay(today ?? 2);
                setHighlightedDay(today ?? 2);
              }}
            >
              Hôm nay
            </button>
            <button
              type="button"
              className="sp-nav-btn"
              onClick={() => setWeekNumber((w) => Math.min(20, w + 1))}
              disabled={weekNumber >= 20}
            >
              <span>Tuần sau</span>
              <ChevronRight size={15} strokeWidth={2.6} aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Dải 4 số liệu dùng chung StatsStrip */}
        <StatsStrip
          items={statsItems}
          ariaLabel="Thống kê lịch học tuần"
          loading={isLoading}
        />

        {/* Dưới 1280px: thẻ Ca tiếp theo thu gọn 1 dòng dưới dải số liệu */}
        {!isDesktopSplit && !isLoading && !isError && nextClassCard}

        {/* Thông báo nghỉ / dạy bù / đổi phòng (giữ nguyên khi không khớp ô buổi cụ thể) */}
        {classNotice && now && makeupEventIds.size === 0 && (
          <div role="note" className="sp-notice">
            <Info size={17} strokeWidth={2.4} aria-hidden="true" />
            <span>
              <strong>Thông báo lớp {classNotice.classCode}:</strong>{" "}
              {classNotice.courseName} ({classNotice.effectiveDate}) —{" "}
              {classNotice.content}
            </span>
          </div>
        )}

        {/* Thanh công cụ: Học kỳ, Tuần/Ngày, chú giải 4 màu, nút + Thêm */}
        <div className="sp-toolbar">
          <div
            className="sp-toolbar-left"
            onKeyDown={(event) => {
              if (
                !(event.target instanceof HTMLElement) ||
                !event.target.closest('[role="tab"]')
              ) {
                return;
              }
              if (
                !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
              ) {
                return;
              }
              const tabs = Array.from(
                event.currentTarget.querySelectorAll<HTMLButtonElement>(
                  '[role="tab"]',
                ),
              );
              const index = tabs.indexOf(
                event.target.closest<HTMLButtonElement>('[role="tab"]')!,
              );
              const next =
                event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? tabs.length - 1
                    : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) %
                      tabs.length;
              event.preventDefault();
              tabs[next]?.focus();
              tabs[next]?.click();
            }}
          >
            <KmaSelect
              className="sp-semester"
              ariaLabel="Chọn học kỳ"
              value={semester}
              onChange={setSemester}
              options={[
                {
                  value: "current",
                  label: MOCK_OVERVIEW_RESPONSE.data.currentSemester,
                },
                { value: "hk2-2526", label: "Học kỳ 2 (2025 – 2026)" },
              ]}
            />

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
            <Plus size={15} strokeWidth={2.6} />
            Thêm buổi học
          </button>
        </div>

        {/* Chú giải 4 màu loại buổi ngay dưới thanh công cụ */}
        <div className="sp-legend" aria-label="Chú giải màu loại buổi học">
          <span className="sp-legend-item">
            <span className="sp-legend-swatch sp-type-class" aria-hidden="true" />
            Lớp
          </span>
          <span className="sp-legend-item">
            <span className="sp-legend-swatch sp-type-lab" aria-hidden="true" />
            Thực hành
          </span>
          <span className="sp-legend-item">
            <span className="sp-legend-swatch sp-type-self" aria-hidden="true" />
            Tự học
          </span>
          <span className="sp-legend-item">
            <span className="sp-legend-swatch sp-type-personal" aria-hidden="true" />
            Cá nhân
          </span>
        </div>

        {isLoading ? (
          <DataSkeleton variant="schedule" count={4} />
        ) : isError ? (
          <ErrorState
            title="Không thể tải thời khóa biểu"
            message="Không thể đồng bộ lịch học từ cổng đào tạo. Vui lòng thử lại."
            onRetry={retryDemo}
          />
        ) : isEmpty ? (
          <EmptyState
            title="Tuần này chưa có buổi học"
            description="Bạn có thể thêm buổi tự học cá nhân hoặc chuyển sang tuần học khác."
            actionLabel="Xem lại lịch mặc định"
            onAction={retryDemo}
          />
        ) : (
          <div className="dash-schedule-layout">
            <div className="sp-main-col">
              {/* Dải 5 ngày T2–T6 phía trên lưới (thay cho panel Tuần này ở cột phải) */}
              <div
                className="sp-day-strip"
                role="group"
                aria-label="Chọn nhanh thứ Hai đến thứ Sáu"
              >
                {weekDays.map((d) => {
                  const dayEvents = activeEvents.filter(
                    (ev) => ev.dayOfWeek === d.day,
                  );
                  const kinds = [...new Set(dayEvents.map((ev) => ev.eventType))];
                  const isToday = d.day === today;
                  const isSelected = selectedDay === d.day;

                  return (
                    <button
                      key={d.day}
                      type="button"
                      className={`sp-day-tile ${isToday ? "is-today" : ""} ${isSelected ? "is-selected" : ""}`}
                      aria-pressed={isSelected}
                      aria-current={isToday ? "date" : undefined}
                      aria-label={`${d.label} ${d.dateHint}, ${dayEvents.length} buổi${isToday ? ", hôm nay" : ""}`}
                      onClick={() => handleSelectDayTile(d.day)}
                    >
                      <span className="sp-day-tile-top">
                        <strong>{d.short}</strong>
                        <small>{d.dateHint}</small>
                      </span>
                      <span className="sp-day-tile-count">
                        {dayEvents.length > 0 ? `${dayEvents.length} buổi` : "Trống"}
                      </span>
                      <span className="sp-day-tile-dots" aria-hidden="true">
                        {kinds.map((k) => (
                          <span key={k} className={`sp-dot sp-type-${k}`} />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Khối lịch chính */}
              <section className="dash-card sp-calendar">
                <div className="dash-card-head">
                  <h2 className="dash-card-title">
                    <Calendar size={17} strokeWidth={2.5} aria-hidden="true" />
                    {viewMode === "week"
                      ? `Thời khóa biểu tuần ${weekNumber}`
                      : `${weekDays.find((d) => d.day === selectedDay)?.label ?? "Lịch ngày"} (${weekDays.find((d) => d.day === selectedDay)?.dateHint ?? ""})`}
                  </h2>
                  <span className="sp-date-range">{weekRange}</span>
                </div>

                {isMobile && viewMode === "week" ? (
                  <div className="sp-mobile-week-groups">
                    {weekDays.map((day) => (
                      <section
                        key={day.day}
                        className={`sp-week-day-group${day.day === today ? " sp-week-day-group--today" : ""}`}
                        aria-labelledby={`schedule-day-${day.day}`}
                        aria-current={day.day === today ? "date" : undefined}
                      >
                        <h3 id={`schedule-day-${day.day}`}>
                          {day.label} ({day.dateHint})
                          {day.day === today && <span>Hôm nay</span>}
                        </h3>
                        <ScheduleDayList
                          weekDays={weekDays}
                          today={today}
                          selectedDay={day.day}
                          showDayPicker={false}
                          onSelectDay={setSelectedDay}
                          events={activeEvents}
                          conflictIds={conflictIds}
                          makeupEventIds={makeupEventIds}
                          onEdit={handleEdit}
                          onDelete={handleDelete}
                        />
                      </section>
                    ))}
                  </div>
                ) : viewMode === "week" ? (
                  <ScheduleWeekGrid
                    weekDays={weekDays}
                    today={today}
                    highlightedDay={highlightedDay}
                    currentMinutes={
                      now ? now.getHours() * 60 + now.getMinutes() : undefined
                    }
                    events={activeEvents}
                    conflictIds={conflictIds}
                    makeupEventIds={makeupEventIds}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                  />
                ) : (
                  <ScheduleDayList
                    weekDays={weekDays}
                    today={today}
                    selectedDay={selectedDay}
                    showDayPicker={false}
                    onSelectDay={setSelectedDay}
                    events={activeEvents}
                    conflictIds={conflictIds}
                    makeupEventIds={makeupEventIds}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                  />
                )}
              </section>

              {/* Thẻ cảnh báo trùng giờ */}
              {messages.length > 0 && (
                <section className="dash-conflict-card" role="alert">
                  <div className="sp-conflict-heading">
                    <AlertTriangle size={18} strokeWidth={2.5} aria-hidden="true" />
                    <strong>Cảnh báo xung đột lịch học ({messages.length})</strong>
                  </div>
                  {messages.map((msg) => (
                    <p key={msg}>{msg}</p>
                  ))}
                </section>
              )}
            </div>

            {/* Cột phải (>=1280px sticky Ca tiếp theo + Form thêm/sửa) */}
            {!isMobile && (
              <aside className="dash-stack sp-sidebar">
                {isDesktopSplit && nextClassCard}
                {eventForm}
              </aside>
            )}
          </div>
        )}
      </div>

      <FloatingActionButton label="Thêm buổi học" onClick={focusEventForm} />
      <ScrollTopButton />

      {isMobile && (
        <BottomSheet
          open={formOpen}
          onClose={() => setFormOpen(false)}
          title={editingEvent ? "Sửa buổi học" : "Thêm buổi học"}
        >
          {eventForm}
        </BottomSheet>
      )}
    </main>
  );
}
