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
import { fetchProfile } from "@/lib/profileApi";
import { termLabel } from "@/lib/studentTerm";
import { formatDmy } from "@/lib/studyData";
import {
  createSchedule,
  deleteSchedule,
  getSchedules,
  mapApiScheduleToEvent,
  updateSchedule,
  type ScheduleItemEvent,
  type SchedulePayload,
} from "@/lib/scheduleApi";
import {
  deleteClassSchedule,
  fetchClassSchedule,
  groupScheduleTerms,
  importClassSchedule,
  type ScheduleTerm,
  type CalendarDay,
  type CalendarEvent,
  type ClassScheduleEvent,
  type ClassWeekDay,
} from "@/lib/classScheduleApi";
import ClassNoticeBanner from "@/components/dashboard/ClassNoticeBanner";
import QldtImportPanel from "@/components/dashboard/QldtImportPanel";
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
import { getSemesterWeek } from "@/lib/semesterWeek";
import { WEEK_DAYS } from "@/lib/mock/dashboard";
import "@/components/dashboard/schedule-pixel.css";

/**
 * Ghép lịch nhập từ /schedule (chỉ xem) với sự kiện cá nhân /schedules.
 * So sánh ngày YYYY-MM-DD theo từng buổi trong tuần để không lệch múi giờ.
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

const mobileStore = makeMediaStore("(max-width: 1023px)");
const desktopSplitStore = makeMediaStore("(min-width: 1280px)");

const CLASS_WEEK_DAYS: CalendarDay[] = [
  ...WEEK_DAYS,
  { day: 7, label: "Thứ Bảy", short: "T7", dateHint: "" },
  { day: 8, label: "Chủ nhật", short: "CN", dateHint: "" },
];

function formatTerm(group: ScheduleTerm, admissionYear: number | null): string {
  const label = termLabel(group.term, admissionYear);
  return `${label} · ${formatDmy(group.from)} – ${formatDmy(group.to)} · ${group.count} buổi`;
}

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

// Thứ Hai của tuần chứa `date`, lệch thêm `weekOffset` tuần.
function getMonday(date: Date, weekOffset = 0): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() - ((date.getDay() + 6) % 7) + weekOffset * 7,
  );
}

function getScheduleWeekDays(
  now: Date | null,
  weekOffset: number,
): (CalendarDay & { iso: string })[] {
  if (!now) {
    return CLASS_WEEK_DAYS.map((item) => ({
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

  return CLASS_WEEK_DAYS.map((item, index) => {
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

function findConflicts(events: CalendarEvent[]): {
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
          CLASS_WEEK_DAYS.find((d) => d.day === a.dayOfWeek)?.label ?? "";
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
  const [classes, setClasses] = useState<ClassScheduleEvent[]>([]);
  const [admissionYear, setAdmissionYear] = useState<number | null>(null);
  const [importOpen, setImportOpen] = useState<boolean | null>(null);
  const terms = useMemo(() => groupScheduleTerms(classes), [classes]);
  const [deleteTarget, setDeleteTarget] = useState<ScheduleTerm | "all" | null>(null);
  const confirmDeleteOpen = deleteTarget !== null;
  const [deletingClasses, setDeletingClasses] = useState(false);
  const [importingClasses, setImportingClasses] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [selectedViewMode, setViewMode] = useState<"week" | "day" | null>(null);
  const [selectedDay, setSelectedDay] = useState<ClassWeekDay>(2);
  const [highlightedDay, setHighlightedDay] = useState<ClassWeekDay | undefined>(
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

    Promise.all([getSchedules(), fetchClassSchedule(), fetchProfile().catch(() => null)])
      .then(([items, sessions, profile]) => {
        if (!active) return;
        setAdmissionYear(profile?.admission_year ?? null);
        setEvents(items.map(mapApiScheduleToEvent));
        setClasses(sessions);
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

  const allWeekDays = useMemo(
    () => getScheduleWeekDays(now, weekOffset),
    [now, weekOffset],
  );

  const allEvents = useMemo(() => [...events, ...classes], [events, classes]);
  // Chỉ thêm cột cuối tuần có buổi đang hiệu lực; luôn giữ đủ T2–T6.
  const weekDays = useMemo(() => allWeekDays.filter((day) =>
    day.day <= 6 || allEvents.some((event) => event.dayOfWeek === day.day &&
      event.validFrom <= day.iso && day.iso <= event.validTo),
  ), [allWeekDays, allEvents]);
  const visibleSelectedDay = weekDays.some((day) => day.day === selectedDay) ? selectedDay : 2;
  const isImportOpen = importOpen ?? (!loading && !loadError && classes.length === 0);

  const weekRange = `${weekDays[0].dateHint} – ${weekDays[weekDays.length - 1].dateHint}`;
  const todayIso = now ? toLocalYmd(now) : "";
  const today = todayIso
    ? weekDays.find((day) => day.iso === todayIso)?.day
    : undefined;

  // Nhãn tuần đang xem: Thứ Hai → Chủ nhật, có năm (lịch có thể sang năm sau).
  const firstDay = allWeekDays[0];
  const lastDay = allWeekDays[allWeekDays.length - 1];
  const fullWeekRange = firstDay.iso
    ? `${firstDay.dateHint}${firstDay.iso.slice(0, 4) !== lastDay.iso.slice(0, 4) ? `/${firstDay.iso.slice(0, 4)}` : ""} – ${lastDay.dateHint}/${lastDay.iso.slice(0, 4)}`
    : "";
  const weekDiffText =
    weekOffset === 0
      ? "Tuần này"
      : weekOffset > 0
        ? `Sau ${weekOffset} tuần`
        : `Trước ${-weekOffset} tuần`;

  // Tuần học kỳ: tuần 1 = tuần chứa ngày bắt đầu sớm nhất của lịch nhập từ qldt
  // (lịch cá nhân không tính). Chuỗi YYYY-MM-DD so sánh trực tiếp được.
  const semesterStart = classes.reduce<string | null>(
    (min, ev) => (min === null || ev.validFrom < min ? ev.validFrom : min), null);
  const semesterEnd = classes.reduce<string | null>(
    (max, ev) => (max === null || ev.validTo > max ? ev.validTo : max), null);

  // "Tuần k" / "Trước học kỳ" / "Sau học kỳ"; null khi chưa nhập lịch qldt.
  function getWeekText(monday: Date): string | null {
    if (!semesterStart || !semesterEnd) return null;
    const [y, m, d] = semesterStart.split("-").map(Number);
    const week = getSemesterWeek(monday, getMonday(new Date(y, m - 1, d)));
    if (week < 1) return "Trước học kỳ";
    if (toLocalYmd(monday) > semesterEnd) return "Sau học kỳ";
    return `Tuần ${week}`;
  }

  // Mốc hôm nay cố định ở tiêu đề, không phụ thuộc tuần đang xem.
  const todayWeekText = now ? getWeekText(getMonday(now)) : null;
  const todayText = now
    ? `${CLASS_WEEK_DAYS.find((d) => d.day === (now.getDay() || 7) + 1)?.label ?? ""} ${toDayMonthHint(now)}/${now.getFullYear()}${todayWeekText ? ` · ${todayWeekText}` : ""}`
    : "";

  const displayWeekText = now ? getWeekText(getMonday(now, weekOffset)) : null;

  const isLoading = demoMode === "loading" || (demoMode === "normal" && loading);
  const isError =
    demoMode === "error" || (demoMode === "normal" && loadError !== null);
  const isDemoEmpty = demoMode === "empty";

  // Lọc lịch có hiệu lực trong tuần đang xem (so sánh chuỗi YYYY-MM-DD, không dùng new Date)
  const activeEvents = useMemo(() => {
    if (isLoading || isError || isDemoEmpty) return [];
    if (!now) return [];
    return allEvents.filter((ev) => {
      const dayEntry = weekDays.find((d) => d.day === ev.dayOfWeek);
      if (!dayEntry || !dayEntry.iso) return false;
      return ev.validFrom <= dayEntry.iso && dayEntry.iso <= ev.validTo;
    });
  }, [isLoading, isError, isDemoEmpty, now, allEvents, weekDays]);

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
    const hours = `${Math.floor(mins / 60)}g${mins % 60 ? String(mins % 60).padStart(2, "0") : ""}`;
    return { hours, periods };
  }, [activeEvents]);

  const isCurrentWeek = weekOffset === 0;
  const nextClassPick = useMemo(() => {
    if (!isCurrentWeek || !now) return { ev: null, countdown: "", tone: "" };
    const current = (now.getDay() === 0 ? 6 : now.getDay() - 1) * 1440 + now.getHours() * 60 + now.getMinutes();
    // Chỉ xét ca còn lại trong tuần đang xem, bao gồm T7/CN.
    const upcoming = activeEvents.filter((event) =>
      (event.dayOfWeek - 2) * 1440 + parseMinutes(event.endTime) > current,
    ).sort((a, b) => (a.dayOfWeek - b.dayOfWeek) * 1440 + parseMinutes(a.startTime) - parseMinutes(b.startTime));
    const ev = upcoming[0] ?? null;
    if (!ev) return { ev: null, countdown: "", tone: "" };
    const delta = (ev.dayOfWeek - 2) * 1440 + parseMinutes(ev.startTime) - current;
    const countdown = delta <= 0 ? "Đang diễn ra" : delta < 60 ? `còn ${delta}p` : delta < 1440
      ? `còn ${Math.floor(delta / 60)}g${delta % 60 ? ` ${delta % 60}p` : ""}`
      : `${CLASS_WEEK_DAYS.find((day) => day.day === ev.dayOfWeek)?.short} ${ev.startTime}`;
    return { ev, countdown, tone: delta <= 120 ? "live" : "" };
  }, [activeEvents, isCurrentWeek, now]);

  const weekTagLabel = displayWeekText
    ? displayWeekText.toUpperCase()
    : isCurrentWeek
      ? "TUẦN NÀY"
      : "TUẦN";

  const statsItems: StatsStripItem[] = [
    {
      id: "sessions",
      label: isCurrentWeek ? "Buổi tuần này" : "Buổi trong tuần",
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
      value: isError ? "—" : totalStudyStats.hours,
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
      tone: "c2",
      tagAlt: true,
    },
  ];

  function handleRetry() {
    if (demoMode !== "normal") {
      retryDemo();
    }
    setLoading(true);
    setLoadError(null);
    setReloadTick((t) => t + 1);
  }

  function handleSelectDayTile(day: ClassWeekDay) {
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
    if (ev.source !== "personal") return;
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
    if (!events.some((event) => event.id === id && event.source === "personal")) return;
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

  async function handleDeleteClasses() {
    if (!deleteTarget || deletingClasses || importingClasses) return;
    setDeletingClasses(true);
    setActionError(null);
    try {
      await deleteClassSchedule(deleteTarget === "all" ? undefined : deleteTarget);
      if (deleteTarget === "all" || terms.length === 1) setImportOpen(true);
      handleRetry();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Không thể xóa lịch đã nhập.");
    } finally {
      setDeleteTarget(null);
      setDeletingClasses(false);
    }
  }

  const defaultValidFrom = weekDays[0]?.iso ?? "";
  const defaultValidTo = allWeekDays[4]?.iso ?? "";

  const eventForm = (
    <ScheduleEventForm
      weekDays={allWeekDays.filter((day): day is ScheduleWeekDayOption => day.day <= 6)}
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

  const hasNoEventsAtAll = isDemoEmpty || allEvents.length === 0;
  const hasNoEventsThisWeek = !hasNoEventsAtAll && activeEvents.length === 0;

  return (
    <main className={`dash-main pg-schedule ${isImportOpen ? "is-import-open" : ""} ${confirmDeleteOpen ? "is-confirm-open" : ""}`}>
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
            {todayText && (
              <span className="sp-header-week">Hôm nay: {todayText}</span>
            )}
          </div>
        </header>

        <ClassNoticeBanner />

        <div className="sp-import-actions">
          <button
            type="button"
            className="sp-nav-btn"
            disabled={importingClasses}
            aria-expanded={isImportOpen}
            aria-controls="sp-import-content"
            onClick={() => setImportOpen(!isImportOpen)}
          >
            {isImportOpen ? "Thu gọn nhập lịch" : "Nhập lịch từ qldt"}
          </button>
          {classes.length > 0 && (
            <button
              type="button"
              className="sp-nav-btn"
              disabled={deletingClasses || importingClasses || loading || !!loadError}
              onClick={() => setDeleteTarget("all")}
            >
              Xóa toàn bộ lịch đã nhập
            </button>
          )}
        </div>
        <div id="sp-import-content" hidden={!isImportOpen}>
          <QldtImportPanel
            title="Nhập lịch từ qldt"
            prefix="sp"
            instructions={[
              "1. Mở trang Thời khóa biểu trên qldt (Kiểu: Hiển thị theo học phần)",
              "2. Bấm Ctrl+A rồi Ctrl+C",
              "3. Dán vào ô dưới rồi bấm Nhập. Lịch mới được thêm vào và chỉ thay thế phần lịch trùng khoảng ngày.",
            ]}
            disabled={deletingClasses}
            onImport={importClassSchedule}
            onBusyChange={setImportingClasses}
            onImported={() => {
              setImportOpen(true);
              handleRetry();
            }}
          />
        </div>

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
            Lịch nhập: màu ổn định theo mã môn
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

        {/* Điều hướng tuần: nằm ngay trên dải ngày/lưới, nhãn cho biết đang xem tuần nào */}
        <div
          className="sp-week-nav"
          role="group"
          aria-label="Điều hướng tuần học"
        >
          <div className="sp-week-label" aria-live="polite">
            <strong>
              {displayWeekText
                ? `${displayWeekText} · ${fullWeekRange}`
                : fullWeekRange || "Tuần"}
            </strong>
            <span className="sp-week-diff">{weekDiffText}</span>
          </div>
          <button
            type="button"
            className="sp-nav-btn sp-nav-prev"
            onClick={() => setWeekOffset((w) => w - 1)}
          >
            <ChevronLeft size={15} strokeWidth={2.6} aria-hidden="true" />
            <span>Tuần trước</span>
          </button>
          <button
            type="button"
            className={`sp-nav-btn sp-nav-today ${isCurrentWeek ? "is-active" : ""}`}
            aria-pressed={isCurrentWeek}
            onClick={() => {
              setWeekOffset(0);
              const nowDow = now
                ? ((now.getDay() === 0 ? 7 : now.getDay()) + 1)
                : 2;
              const safeDay: ClassWeekDay =
                nowDow as ClassWeekDay;
              setSelectedDay(safeDay);
              setHighlightedDay(safeDay);
            }}
          >
            Hôm nay
          </button>
          <button
            type="button"
            className="sp-nav-btn sp-nav-next"
            onClick={() => setWeekOffset((w) => w + 1)}
          >
            <span>Tuần sau</span>
            <ChevronRight size={15} strokeWidth={2.6} aria-hidden="true" />
          </button>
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
                  description="Nhập lịch từ qldt ở phía trên hoặc thêm sự kiện cá nhân để bắt đầu."
                  actionLabel={
                    isDemoEmpty ? "Xem lại lịch hiện tại" : "Thêm buổi học"
                  }
                  onAction={isDemoEmpty ? retryDemo : focusEventForm}
                />
              ) : (
                <>
                  {/* Dải ngày có thêm T7/CN khi tuần này có buổi học cuối tuần. */}
                  <div
                    className="sp-day-strip"
                    role="group"
                    aria-label="Chọn nhanh ngày trong tuần"
                  >
                    {weekDays.map((d) => {
                      const dayEvents = activeEvents.filter(
                        (ev) => ev.dayOfWeek === d.day,
                      );
                      const kinds = [
                        ...new Set(dayEvents.map((ev) => ev.eventType)),
                      ];
                      const isToday = d.day === today;
                      const isSelected = visibleSelectedDay === d.day;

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
                      title={isCurrentWeek ? "Tuần này chưa có buổi học" : "Tuần đang xem chưa có buổi học"}
                      description="Không có lịch học nào đang có hiệu lực trong tuần đang xem. Bạn có thể chuyển sang tuần khác hoặc thêm buổi học mới."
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
                            ? displayWeekText
                              ? `Thời khóa biểu · ${displayWeekText}`
                              : "Thời khóa biểu tuần"
                            : `${weekDays.find((d) => d.day === visibleSelectedDay)?.label ?? "Lịch ngày"} (${weekDays.find((d) => d.day === visibleSelectedDay)?.dateHint ?? ""})`}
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
                          selectedDay={visibleSelectedDay}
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

        {terms.length > 0 && !loading && !loadError && (
          <section className="sp-import-panel">
            <h2 className="sp-import-title">Các kỳ đã nhập</h2>
            {terms.map((term) => (
              <div key={term.code} className="sp-import-actions sp-term-row">
                <span>{formatTerm(term, admissionYear)}</span>
                <button
                  type="button"
                  className="sp-nav-btn"
                  aria-label={`Xóa kỳ này: ${formatTerm(term, admissionYear)}`}
                  disabled={deletingClasses || importingClasses}
                  onClick={() => setDeleteTarget(term)}
                >
                  Xóa kỳ này
                </button>
              </div>
            ))}
          </section>
        )}
      </div>

      <FloatingActionButton label="Thêm buổi học" onClick={focusEventForm} />
      <ScrollTopButton />

      <BottomSheet
        open={confirmDeleteOpen}
        title={deleteTarget === "all" ? "Xóa toàn bộ lịch đã nhập?" : "Xóa kỳ này?"}
        onClose={() => { if (!deletingClasses) setDeleteTarget(null); }}
      >
        <p>
          {deleteTarget === "all"
            ? "Toàn bộ lịch nhập từ qldt sẽ bị xóa."
            : deleteTarget && `${formatTerm(deleteTarget, admissionYear)} sẽ bị xóa.`}
          {" "}Các sự kiện cá nhân vẫn được giữ.
        </p>
        <div className="admin-dialog-actions">
          <button type="button" className="sp-nav-btn" disabled={deletingClasses} onClick={() => setDeleteTarget(null)}>
            Hủy
          </button>
          <button type="button" className="admin-btn admin-btn--primary" disabled={deletingClasses} onClick={handleDeleteClasses}>
            {deletingClasses ? "Đang xóa…" : deleteTarget === "all" ? "Xóa toàn bộ" : "Xóa kỳ này"}
          </button>
        </div>
      </BottomSheet>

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
