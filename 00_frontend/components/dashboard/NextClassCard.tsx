"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/ui/DataStates";
import { fetchClassSchedule, type CalendarEvent } from "@/lib/classScheduleApi";
import { getSchedules, mapApiScheduleToEvent } from "@/lib/scheduleApi";
import {
  WEEKDAY_LABELS,
  eventsOnDate,
  formatDmy,
  pickNextClass,
  toYmd,
  type NextClass,
} from "@/lib/studyData";
import "./overview-pixel.css";

// Nhiều khối trên trang Tổng quan cùng cần lịch: dùng chung một lần gọi API đang chạy.
let pendingLoad: Promise<CalendarEvent[]> | null = null;

function loadScheduleEvents(): Promise<CalendarEvent[]> {
  if (!pendingLoad) {
    pendingLoad = Promise.allSettled([getSchedules(), fetchClassSchedule()])
      .then(([personal, classes]) => {
        // Chỉ báo lỗi khi cả hai nguồn đều hỏng; một nguồn hỏng vẫn hiện nguồn còn lại.
        if (personal.status === "rejected" && classes.status === "rejected") {
          throw personal.reason;
        }
        return [
          ...(personal.status === "fulfilled" ? personal.value.map(mapApiScheduleToEvent) : []),
          ...(classes.status === "fulfilled" ? classes.value : []),
        ];
      })
      .finally(() => {
        pendingLoad = null;
      });
  }
  return pendingLoad;
}

/** Lịch thật (lịch nhập qldt + lịch cá nhân) và giờ hiện tại (cập nhật mỗi 30 giây). */
export function useScheduleEvents() {
  const [events, setEvents] = useState<CalendarEvent[] | null>(null);
  const [error, setError] = useState(false);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadScheduleEvents()
      .then((list) => {
        if (!cancelled) setEvents(list);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const tick = () => setNow(new Date());
    const initial = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 30_000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, []);

  return { events, error, now, loading: (events === null && !error) || now === null };
}

function formatCountdown(minutes: number): string {
  if (minutes < 60) return `còn ${minutes}p`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `còn ${h}g${String(m).padStart(2, "0")}` : `còn ${h}g`;
}

// Nhãn đầu vé: đang học / hôm nay / ngày khác.
function ticketLabel(next: NextClass): string {
  if (next.ongoing) return "Đang học";
  if (next.dayOffset === 0) {
    return next.minutesUntil <= 120
      ? `Sắp học · ${formatCountdown(next.minutesUntil)}`
      : `Hôm nay · ${next.ev.startTime}`;
  }
  const day = next.dayOffset === 1 ? "Ngày mai" : WEEKDAY_LABELS[next.ev.dayOfWeek];
  return `${day} ${formatDmy(toYmd(next.date)).slice(0, 5)} · ${next.ev.startTime}`;
}

/**
 * Vé "Ca tiếp theo" trong hero, tính từ lịch thật.
 */
export default function NextClassCard() {
  const { events, error, now, loading } = useScheduleEvents();
  const next = events && now ? pickNextClass(events, now) : null;

  let head = "Không có ca học trong 7 ngày tới";
  if (loading) head = "Đang tải lịch học…";
  else if (error) head = "Không tải được lịch học";
  else if (events?.length === 0) head = "Chưa có lịch học";
  else if (next) head = ticketLabel(next);

  const ev = next?.ev;
  const details = ev ? `${ev.courseName} · ${ev.startTime}${ev.room ? ` · ${ev.room}` : ""}` : "";
  const live = next && (next.ongoing || (next.dayOffset === 0 && next.minutesUntil <= 120));
  return (
    <Link
      href="/dashboard/schedule"
      className="ov-next ov-class-ticket"
      aria-label={`${head}${details ? `: ${details}` : ""}. Xem lịch học`}
      title={details || head}
    >
      <Image src="/assets/pixel/ico-book.webp" alt="" width={28} height={24} className="ov-next-ico" />
      <span className="ov-ticket-details">
        <span className={`ov-ticket-label${live ? " ov-ticket-label--live" : ""}`}>{head}</span>
        {ev && (
          <span className="ov-ticket-line">
            <span className="ov-next-name">{ev.courseName}</span>
            <span className="ov-ticket-meta">
              {" "}· <time>{ev.startTime}</time>
              {ev.room ? ` · ${ev.room}` : ""}
            </span>
          </span>
        )}
      </span>
    </Link>
  );
}

/** Lịch hôm nay: các buổi có hiệu lực hôm nay (lịch nhập + lịch cá nhân). */
export function TodaySchedule() {
  const router = useRouter();
  const { events, error, now, loading } = useScheduleEvents();
  const today = events && now ? eventsOnDate(events, now) : [];

  let body;
  if (loading) {
    body = <p style={{ margin: 0 }}>Đang tải lịch học…</p>;
  } else if (error) {
    body = <p style={{ margin: 0 }}>Không tải được lịch học. Vui lòng thử lại sau.</p>;
  } else if (events?.length === 0) {
    body = (
      <EmptyState
        title="Chưa có lịch học"
        description="Dán thời khóa biểu từ qldt để xem các buổi học hôm nay."
        actionLabel="Nhập lịch từ qldt"
        onAction={() => router.push("/dashboard/schedule")}
      />
    );
  } else if (today.length === 0) {
    body = <p style={{ margin: 0 }}>Hôm nay không có buổi học nào.</p>;
  } else {
    body = (
      <div className="ov-list">
        {today.map((ev) => (
          <Link key={ev.id} href="/dashboard/schedule" className="ov-sched-row">
            <span className="ov-time-box">{ev.startTime}</span>
            <span className="ov-sched-main">
              <strong className="ov-ell">{ev.courseName}</strong>
              <span className="ov-room">
                {[ev.room, ev.lecturer].filter(Boolean).join(" · ")}
                {ev.room || ev.lecturer ? " · " : ""}
                {ev.startTime}–{ev.endTime}
              </span>
            </span>
          </Link>
        ))}
      </div>
    );
  }

  return (
    <section className="ov-box ov-panel" aria-labelledby="ov-sched-title">
      <div className="ov-panel-head">
        <h2 className="ov-panel-title" id="ov-sched-title">
          Lịch học hôm nay
        </h2>
        <Link href="/dashboard/schedule" className="ov-link">
          Xem lịch tuần ›
        </Link>
      </div>
      {body}
    </section>
  );
}
