"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  MOCK_SCHEDULE_RESPONSE,
  WEEK_DAYS,
  type ScheduleEvent,
} from "@/lib/mock/dashboard";
import "./overview-pixel.css";

const WEEK = 7 * 1440;
const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
// Phút tính từ 00:00 Thứ Hai (lịch mẫu chỉ có T2-T6).
const weekMin = (d: number, t: string) => (d - 2) * 1440 + toMin(t);

function formatCountdown(deltaMin: number): string {
  if (deltaMin < 60) return `còn ${deltaMin}p`;
  const h = Math.floor(deltaMin / 60);
  const m = deltaMin % 60;
  return m > 0 ? `còn ${h}g${String(m).padStart(2, "0")}` : `còn ${h}g`;
}

export interface NextClassPick {
  ev: ScheduleEvent | null;
  label: string;
  countdown: string;
  tone: "" | "live";
}

/** Chọn tiết đang học / sắp tới gần nhất từ danh sách buổi học theo giờ hiện tại (dùng chung Overview & Schedule). */
export function pickNextScheduleClass(
  events: ScheduleEvent[],
  now: Date | null,
  fallback: ScheduleEvent | null = null,
): NextClassPick {
  if (!now) {
    return {
      ev: fallback,
      label: fallback ? "Tiết kế tiếp" : "",
      countdown: "",
      tone: "",
    };
  }
  const dow = now.getDay() === 0 ? 8 : now.getDay() + 1;
  const t = (dow - 2) * 1440 + now.getHours() * 60 + now.getMinutes();
  let best: { ev: ScheduleEvent; delta: number } | null = null;
  for (const ev of events) {
    if (
      t >= weekMin(ev.dayOfWeek, ev.startTime) &&
      t < weekMin(ev.dayOfWeek, ev.endTime)
    ) {
      return {
        ev,
        label: "Đang học",
        countdown: "Đang diễn ra",
        tone: "live",
      };
    }
    const delta = (weekMin(ev.dayOfWeek, ev.startTime) - t + WEEK) % WEEK;
    if (!best || delta < best.delta) best = { ev, delta };
  }
  if (!best) return { ev: null, label: "", countdown: "", tone: "" };
  if (best.delta <= 120) {
    return {
      ev: best.ev,
      label: `Sắp học · còn ${best.delta} phút`,
      countdown: formatCountdown(best.delta),
      tone: "live",
    };
  }
  const isToday = best.delta < 1440 && best.ev.dayOfWeek === dow;
  const day = isToday
    ? "Hôm nay"
    : (WEEK_DAYS.find((d) => d.day === best.ev.dayOfWeek)?.label ?? "");
  return {
    ev: best.ev,
    label: `Tiết kế tiếp · ${day} ${best.ev.startTime}`,
    countdown:
      best.delta < 1440
        ? formatCountdown(best.delta)
        : `${WEEK_DAYS.find((d) => d.day === best.ev.dayOfWeek)?.short ?? day} ${best.ev.startTime}`,
    tone: "",
  };
}

/** Chọn tiết đang học / sắp tới gần nhất từ lịch mẫu theo giờ hiện tại và dựng nhãn tiếng Việt. */
function pickClass(fallback: ScheduleEvent | null, now: Date | null) {
  return pickNextScheduleClass(MOCK_SCHEDULE_RESPONSE.data, now, fallback);
}

/** Vé lịch học trong hero; giữ nguyên lịch mẫu ở khối bên dưới. */
export default function NextClassCard({ nextClass }: { nextClass: ScheduleEvent | null }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    const initial = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 30_000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, []);
  const { ev, label, tone } = pickClass(nextClass, now);
  const details = ev ? `${ev.courseName} · ${ev.startTime} · ${ev.room}` : "";
  const head = ev ? label : "Hôm nay không có tiết";
  return (
    <Link
      href="/dashboard/schedule"
      className="ov-next ov-class-ticket"
      aria-label={`${head}${details ? `: ${details}` : ""}. Xem lịch học`}
      title={details || head}
    >
      <Image src="/assets/pixel/ico-book.webp" alt="" width={28} height={24} className="ov-next-ico" />
      <span className="ov-ticket-details">
        <span className={`ov-ticket-label${tone ? " ov-ticket-label--live" : ""}`}>{head}</span>
        {ev && (
          <span className="ov-ticket-line">
            <span className="ov-next-name">{ev.courseName}</span>
            <span className="ov-ticket-meta"> · <time>{ev.startTime}</time> · {ev.room}</span>
          </span>
        )}
      </span>
      <span className="ov-ticket-sample-tag">Mẫu</span>
    </Link>
  );
}

/** Lịch hôm nay: các buổi cùng ngày với buổi tiếp theo (dữ liệu mẫu). */
export function TodaySchedule({ nextClass }: { nextClass: ScheduleEvent | null }) {
  const events = nextClass
    ? MOCK_SCHEDULE_RESPONSE.data
        .filter((ev) => ev.dayOfWeek === nextClass.dayOfWeek)
        .sort((a, b) => a.startPeriod - b.startPeriod)
    : [];
  return (
    <section className="ov-box ov-panel" aria-labelledby="ov-sched-title">
      <div className="ov-panel-head">
        <h2 className="ov-panel-title" id="ov-sched-title">
          Lịch học hôm nay
          <span className="ov-badge">Dữ liệu mẫu</span>
        </h2>
        <Link href="/dashboard/schedule" className="ov-link">
          Xem lịch tuần ›
        </Link>
      </div>
      {events.length === 0 ? (
        <p style={{ margin: 0 }}>Hôm nay không có buổi học nào.</p>
      ) : (
        <div className="ov-list">
          {events.map((ev) => (
            <Link key={ev.id} href="/dashboard/schedule" className="ov-sched-row">
              <span className="ov-time-box">{ev.startTime}</span>
              <span className="ov-sched-main">
                <strong className="ov-ell">{ev.courseName}</strong>
                <span className="ov-room">
                  {ev.room} · {ev.lecturer} · {ev.startTime}–{ev.endTime}
                </span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
