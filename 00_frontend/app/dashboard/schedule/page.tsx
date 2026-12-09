"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  List,
  MapPin,
  Plus,
  Timer,
} from "lucide-react";
import { ApiError } from "@/lib/api";
import { foxyReact } from "@/lib/foxyReact";
import {
  createSchedule,
  deleteSchedule,
  getSchedules,
  mapApiScheduleToEvent,
  updateSchedule,
  type ScheduleItemEvent,
  type SchedulePayload,
} from "@/lib/scheduleApi";
import { pickNextScheduleClass } from "@/components/dashboard/NextClassCard";
import StatsStrip, {
  type StatsStripItem,
} from "@/components/dashboard/StatsStrip";
import ScheduleWeekGrid from "@/components/dashboard/ScheduleWeekGrid";
import ScheduleDayList from "@/components/dashboard/ScheduleDayList";
import ScheduleEventForm, {
  type ScheduleWeekDayOption,
} from "@/components/dashboard/ScheduleEventForm";
import BottomSheet from "@/components/ui/BottomSheet";
import FloatingActionButton from "@/components/ui/FloatingActionButton";
import ScrollTopButton from "@/components/ui/ScrollTopButton";
import {
  DataSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/ui/DataStates";
import KmaSegmentedTabs from "@/components/ui/KmaSegmentedTabs";
import { useDemoState } from "@/components/ui/useDemoState";
import { WEEK_DAYS, type WeekDay } from "@/lib/mock/dashboard";
import "@/components/dashboard/schedule-pixel.css";

/**
 * Trang Lịch học (/dashboard/schedule) nối với backend thật (/api/schedules):
 * - Tải danh sách lịch từ GET /schedules khi vào trang (có trạng thái đang tải, lỗi + thử lại, rỗng).
 * - Lọc lịch đang có hiệu lực theo tuần đang xem bằng so sánh chuỗi YYYY-MM-DD (valid_from <= ngày <= valid_to).
 * - Thêm / Sửa / Xóa qua POST / PUT / DELETE /schedules và cập nhật giao diện ngay lập tức.
 * - Hiển thị lỗi 400 ngay dưới từng trường trong form; lỗi 401 tự chuyển về /login qua apiFetch.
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

function toLocalYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function toDayMonthHint(date: Date): string {
  const d = String(date.getDate()).padStart(2, "0");
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${d}/${m}`;
}

function getIsoWeekNumber(date: Date): number {
  const tmp = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dayNum = tmp.getDay() || 7;
  tmp.setDate(tmp.getDate() + 4 - dayNum);
  const yearStart = new Date(tmp.getFullYear(), 0, 1);
  return Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
}

function getScheduleWeekDays(
  now: Date | null,
  weekOffset: number,
): ScheduleWeekDayOption[] {
  if (!now) {
    return WEEK_DAYS.map((item) => ({
      day: item.day,
      label: item.label,
      short: item.short,
      dateHint: "--/--",
      iso: "",
    }));
  }

  const monday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - ((now.getDay() + 6) % 7) + weekOffset * 7,
  );

  return WEEK_DAYS.map((item, index) => {
    const date = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + index,
    );
    return {
      day: item.day,
      label: item.label,
      short: item.short,
      iso: toLocalYmd(date),
      dateHint: toDayMonthHint(date),
    };
  });
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function findConflicts(events: ScheduleItemEvent[]): {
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
  const [events, setEvents] = useState<ScheduleItemEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [selectedViewMode, setViewMode] = useState<"week" | "day" | null>(null);
  const [selectedDay, setSelectedDay] = useState<WeekDay>(2);
  const [highlightedDay, setHighlightedDay] = useState<WeekDay | undefined>(
    undefined,
  );
  const [weekOffset, setWeekOffset] = useState(0);
  const [editingEvent, setEditingEvent] = useState<ScheduleItemEvent | null>(
    null,
  );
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

  useEffect(() => {
    let active = true;

    getSchedules()
      .then((items) => {
        if (!active) return;
        setEvents(items.map(mapApiScheduleToEvent));
        setLoadError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          return;
        }
        setLoadError(
          err instanceof Error && err.message
            ? err.message
            : "Không thể tải thời khóa biểu từ máy chủ. Vui lòng thử lại.",
        );
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadTick]);

  const weekDays = useMemo(
    () => getScheduleWeekDays(now, weekOffset),
    [now, weekOffset],
  );

  const weekRange = `${weekDays[0].dateHint} – ${weekDays[weekDays.length - 1].dateHint}`;
  const todayIso = now ? toLocalYmd(now) : "";
  const today = todayIso
    ? weekDays.find((day) => day.iso === todayIso)?.day
    : undefined;

  const displayWeekNumber = useMemo(() => {
    if (!now) return null;
    const monday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - ((now.getDay() + 6) % 7) + weekOffset * 7,
    );
    return getIsoWeekNumber(monday);
  }, [now, weekOffset]);

  const isLoading = demoMode === "loading" || (demoMode === "normal" && loading);
  const isError =
    demoMode === "error" || (demoMode === "normal" && loadError !== null);
  const isDemoEmpty = demoMode === "empty";

  // Lọc lịch có hiệu lực trong tuần đang xem (so sánh chuỗi YYYY-MM-DD, không dùng new Date)
  const activeEvents = useMemo(() => {
    if (isLoading || isError || isDemoEmpty) return [];
    if (!now) return [];
    return events.filter((ev) => {
      const dayEntry = weekDays.find((d) => d.day === ev.dayOfWeek);
      if (!dayEntry || !dayEntry.iso) return false;
      return ev.validFrom <= dayEntry.iso && dayEntry.iso <= ev.validTo;
    });
  }, [isLoading, isError, isDemoEmpty, now, events, weekDays]);

  const { conflictIds, messages } = useMemo(
    () => findConflicts(activeEvents),
    [activeEvents],
  );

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

  const isCurrentWeek = weekOffset === 0;
  const nextClassPick = useMemo(
    () =>
      isCurrentWeek && now
        ? pickNextScheduleClass(activeEvents, now, null)
        : { ev: null, label: "", countdown: "", tone: "" as const },
    [activeEvents, isCurrentWeek, now],
  );

  const weekTagLabel = isCurrentWeek
    ? "TUẦN NÀY"
    : displayWeekNumber !== null
      ? `TUẦN ${displayWeekNumber}`
      : "TUẦN";

  const statsItems: StatsStripItem[] = [
    {
      id: "sessions",
      label: "Buổi tuần này",
      tag: weekTagLabel,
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
          ? nextClassPick.ev.room
            ? `${nextClassPick.countdown} · ${nextClassPick.ev.room}`
            : nextClassPick.countdown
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

  function handleRetry() {
    if (demoMode !== "normal") {
      retryDemo();
      return;
    }
    setLoading(true);
    setLoadError(null);
    setReloadTick((t) => t + 1);
  }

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

  async function handleSaveSchedule(payload: SchedulePayload) {
    setActionError(null);

    if (editingEvent) {
      const updated = await updateSchedule(editingEvent.apiId, payload);
      const mapped = mapApiScheduleToEvent(updated);
      setEvents((prev) =>
        prev.map((item) => (item.id === mapped.id ? mapped : item)),
      );
      foxyReact("success", "Đã cập nhật buổi học!");
      setEditingEvent(null);
      setFormOpen(false);
    } else {
      const created = await createSchedule(payload);
      const mapped = mapApiScheduleToEvent(created);
      setEvents((prev) => [...prev, mapped]);
      foxyReact("success", "Đã thêm buổi học!");
      setFormOpen(false);
    }
  }

  function handleEdit(ev: ScheduleItemEvent) {
    setActionError(null);
    setEditingEvent(ev);
    if (isMobile) {
      setFormOpen(true);
      return;
    }
    const input = document.getElementById("schedule-event-title");
    input?.scrollIntoView({ behavior: "smooth", block: "center" });
    input?.focus();
  }

  async function handleDelete(id: string) {
    if (deletingId === id) return;
    setActionError(null);
    setDeletingId(id);

    try {
      await deleteSchedule(id);
      setEvents((prev) => prev.filter((item) => item.id !== id));
      foxyReact("success", "Đã xóa buổi học.");
      if (editingEvent?.id === id) {
        setEditingEvent(null);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return;
      }
      setActionError(
        err instanceof Error && err.message
          ? err.message
          : "Không thể xóa buổi học. Vui lòng thử lại.",
      );
      foxyReact("error", "Không thể xóa buổi học.");
    } finally {
      setDeletingId(null);
    }
  }

  const defaultValidFrom = weekDays[0]?.iso ?? "";
  const defaultValidTo = weekDays[weekDays.length - 1]?.iso ?? "";

  const eventForm = (
    <ScheduleEventForm
      weekDays={weekDays}
      key={
        editingEvent
          ? `edit-${editingEvent.id}`
          : `create-${defaultValidFrom}`
      }
      initialEvent={editingEvent}
      existingEvents={events}
      defaultValidFrom={defaultValidFrom}
      defaultValidTo={defaultValidTo}
      onSubmit={handleSaveSchedule}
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
              ? "Đang xem tuần khác (bấm Hôm nay để xem ca sắp tới trong tuần này)."
              : "Không còn ca học nào sắp tới trong tuần."}
        </p>
      ) : (
        <div className="sp-next-body">
          <strong className="sp-next-course">
            {nextClassPick.ev.courseName}
          </strong>
          <div className="sp-next-meta">
            <span>
              <Clock size={13} aria-hidden="true" />
              {nextClassPick.ev.startTime} – {nextClassPick.ev.endTime}
            </span>
            {nextClassPick.ev.room && (
              <span>
                <MapPin size={13} aria-hidden="true" />
                {nextClassPick.ev.room}
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );

  const hasNoEventsAtAll = isDemoEmpty || events.length === 0;
  const hasNoEventsThisWeek = !hasNoEventsAtAll && activeEvents.length === 0;

  return (
    <main className="dash-main pg-schedule">
      <div className="sp-stack">
        {/* Tiêu đề 1 dòng + điều hướng tuần */}
        <header className="sp-header">
          <div className="sp-header-left">
            <h1 className="dash-title-plate">
              <span className="dash-title-plate-ico" aria-hidden="true">
                <CalendarDays size={20} strokeWidth={2.4} />
              </span>
              <span className="dash-title-plate-text">Lịch học</span>
            </h1>
            <span className="sp-header-sep" aria-hidden="true">
              ·
            </span>
            <span className="sp-header-week">
              {displayWeekNumber !== null
                ? `Tuần ${displayWeekNumber} · ${weekRange}`
                : weekRange}
            </span>
          </div>

          <div
            className="sp-week-nav"
            role="group"
            aria-label="Điều hướng tuần học"
          >
            <button
              type="button"
              className="sp-nav-btn"
              onClick={() => setWeekOffset((w) => w - 1)}
            >
              <ChevronLeft size={15} strokeWidth={2.6} aria-hidden="true" />
              <span>Tuần trước</span>
            </button>
            <button
              type="button"
              className="sp-nav-btn sp-nav-btn--today"
              onClick={() => {
                setWeekOffset(0);
                const nowDow = now
                  ? ((now.getDay() === 0 ? 7 : now.getDay()) + 1)
                  : 2;
                const safeDay: WeekDay =
                  nowDow >= 2 && nowDow <= 6 ? (nowDow as WeekDay) : 2;
                setSelectedDay(safeDay);
                setHighlightedDay(safeDay);
              }}
            >
              Hôm nay
            </button>
            <button
              type="button"
              className="sp-nav-btn"
              onClick={() => setWeekOffset((w) => w + 1)}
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

        {/* Thanh công cụ: Tuần/Ngày + nút + Thêm */}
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
                    : (index +
                        (event.key === "ArrowRight" ? 1 : -1) +
                        tabs.length) %
                      tabs.length;
              event.preventDefault();
              tabs[next]?.focus();
              tabs[next]?.click();
            }}
          >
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
            <span
              className="sp-legend-swatch sp-type-class"
              aria-hidden="true"
            />
            Lớp
          </span>
          <span className="sp-legend-item">
            <span
              className="sp-legend-swatch sp-type-lab"
              aria-hidden="true"
            />
            Thực hành
          </span>
          <span className="sp-legend-item">
            <span
              className="sp-legend-swatch sp-type-self"
              aria-hidden="true"
            />
            Tự học
          </span>
          <span className="sp-legend-item">
            <span
              className="sp-legend-swatch sp-type-personal"
              aria-hidden="true"
            />
            Cá nhân
          </span>
        </div>

        {actionError && (
          <div className="sp-action-error" role="alert">
            <AlertCircle size={16} style={{ flex: "none", marginTop: 1 }} />
            <span>{actionError}</span>
          </div>
        )}

        {isLoading ? (
          <DataSkeleton variant="schedule" count={4} />
        ) : isError ? (
          <ErrorState
            title="Không thể tải thời khóa biểu"
            message={
              loadError ??
              "Không thể đồng bộ lịch học từ máy chủ. Vui lòng thử lại."
            }
            onRetry={handleRetry}
          />
        ) : (
          <div className="dash-schedule-layout">
            <div className="sp-main-col">
              {hasNoEventsAtAll ? (
                <EmptyState
                  title="Chưa có lịch học nào"
                  description="Bạn chưa có buổi học nào được lưu. Hãy thêm buổi học đầu tiên để bắt đầu quản lý thời khóa biểu."
                  actionLabel={
                    isDemoEmpty ? "Xem lại lịch hiện tại" : "Thêm buổi học"
                  }
                  onAction={isDemoEmpty ? retryDemo : focusEventForm}
                />
              ) : (
                <>
                  {/* Dải 5 ngày T2–T6 phía trên lưới */}
                  <div
                    className="sp-day-strip"
                    role="group"
                    aria-label="Chọn nhanh thứ Hai đến thứ Sáu"
                  >
                    {weekDays.map((d) => {
                      const dayEvents = activeEvents.filter(
                        (ev) => ev.dayOfWeek === d.day,
                      );
                      const kinds = [
                        ...new Set(dayEvents.map((ev) => ev.eventType)),
                      ];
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
                            {dayEvents.length > 0
                              ? `${dayEvents.length} buổi`
                              : "Trống"}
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

                  {hasNoEventsThisWeek ? (
                    <EmptyState
                      title="Tuần này chưa có buổi học"
                      description="Không có lịch học nào đang có hiệu lực trong tuần này. Bạn có thể chuyển sang tuần khác hoặc thêm buổi học mới."
                      actionLabel="Thêm buổi học"
                      onAction={focusEventForm}
                    />
                  ) : (
                    /* Khối lịch chính */
                    <section className="dash-card sp-calendar">
                      <div className="dash-card-head">
                        <h2 className="dash-card-title">
                          <Calendar
                            size={17}
                            strokeWidth={2.5}
                            aria-hidden="true"
                          />
                          {viewMode === "week"
                            ? displayWeekNumber !== null
                              ? `Thời khóa biểu tuần ${displayWeekNumber}`
                              : "Thời khóa biểu tuần"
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
                              aria-current={
                                day.day === today ? "date" : undefined
                              }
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
                                deletingId={deletingId}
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
                            now
                              ? now.getHours() * 60 + now.getMinutes()
                              : undefined
                          }
                          events={activeEvents}
                          conflictIds={conflictIds}
                          deletingId={deletingId}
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
                          deletingId={deletingId}
                          onEdit={handleEdit}
                          onDelete={handleDelete}
                        />
                      )}
                    </section>
                  )}

                  {/* Thẻ cảnh báo trùng giờ */}
                  {messages.length > 0 && (
                    <section className="dash-conflict-card" role="alert">
                      <div className="sp-conflict-heading">
                        <AlertTriangle
                          size={18}
                          strokeWidth={2.5}
                          aria-hidden="true"
                        />
                        <strong>
                          Cảnh báo xung đột lịch học ({messages.length})
                        </strong>
                      </div>
                      {messages.map((msg) => (
                        <p key={msg}>{msg}</p>
                      ))}
                    </section>
                  )}
                </>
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
