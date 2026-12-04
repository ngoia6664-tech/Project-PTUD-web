"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, TrainFront } from "lucide-react";
import {
  MOCK_SCHEDULE_RESPONSE,
  WEEK_DAYS,
  type ScheduleEvent,
} from "@/lib/mock/dashboard";
import FoxyTraveler, { type TravelerState } from "./FoxyTraveler";
import "./schedule-hero.css";

// Week 12 is the mock timetable's anchor; navigation keeps its original bounds.
export function getScheduleWeekDays(weekNumber: number) {
  const [day, month] = WEEK_DAYS[0].dateHint.split("/").map(Number);
  const year = Number(MOCK_SCHEDULE_RESPONSE.fetchedAt.slice(0, 4));
  return WEEK_DAYS.map((item, index) => {
    const date = new Date(year, month - 1, day + (weekNumber - 12) * 7 + index);
    return {
      ...item,
      date,
      dateHint: `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`,
    };
  });
}

export function getUpcomingScheduleEvents(events: ScheduleEvent[], now: Date, weekNumber = 12) {
  const weekDays = getScheduleWeekDays(weekNumber);
  return events
    .map((event) => {
      const [startHour, startMinute] = event.startTime.split(":").map(Number);
      const [endHour, endMinute] = event.endTime.split(":").map(Number);
      const start = event.repeatWeekly
        ? new Date(now.getFullYear(), now.getMonth(), now.getDate() +
            (event.dayOfWeek - 1 - now.getDay() + 7) % 7, startHour, startMinute)
        : new Date(weekDays[event.dayOfWeek - 2].date);
      start.setHours(startHour, startMinute, 0, 0);
      const end = new Date(start);
      end.setHours(endHour, endMinute, 0, 0);
      if (event.repeatWeekly && end <= now) {
        start.setDate(start.getDate() + 7);
        end.setDate(end.getDate() + 7);
      }

      const inProgress = start <= now && now < end;
      const minutes = Math.ceil((start.getTime() - now.getTime()) / 60_000);
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      const dateHint = `${String(start.getDate()).padStart(2, "0")}/${String(start.getMonth() + 1).padStart(2, "0")}`;
      let status = `${WEEK_DAYS.find((day) => day.day === event.dayOfWeek)?.short} ${dateHint}`;
      if (inProgress) status = "Đang diễn ra";
      else if (start.toDateString() === now.toDateString()) {
        status = minutes < 60 ? `Còn ${minutes} phút`
          : minutes <= 180 ? `Còn ${Math.ceil(minutes / 60)} giờ` : "Hôm nay";
      } else if (start.toDateString() === tomorrow.toDateString()) status = "Ngày mai";

      return {
        event, start, end, status, dateHint,
        progress: inProgress
          ? Math.min(100, Math.max(0, (now.getTime() - start.getTime()) / (end.getTime() - start.getTime()) * 100))
          : null,
      };
    })
    .filter(({ end }) => end > now)
    .sort((a, b) => a.start.getTime() - b.start.getTime())
    .slice(0, 3);
}

export function getScheduleBoard(events: ScheduleEvent[], now: Date, weekNumber: number) {
  const weekDays = getScheduleWeekDays(weekNumber);
  const today = events.filter((event) => event.dayOfWeek === now.getDay() + 1 &&
    (event.repeatWeekly || weekDays[event.dayOfWeek - 2].date.toDateString() === now.toDateString()));
  // Keep the sidebar's existing three-result cap while retaining every ca here.
  const upcoming = today.length ? [] : events.flatMap((event) => getUpcomingScheduleEvents([event], now, weekNumber))
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  const stops = today.length
    ? today.map((event) => {
      const start = new Date(now);
      const end = new Date(now);
      const [startHour, startMinute] = event.startTime.split(":").map(Number);
      const [endHour, endMinute] = event.endTime.split(":").map(Number);
      start.setHours(startHour, startMinute, 0, 0);
      end.setHours(endHour, endMinute, 0, 0);
      return { event, start, end };
    }).sort((a, b) => a.start.getTime() - b.start.getTime())
    : upcoming.filter((stop) => stop.start.toDateString() === upcoming[0]?.start.toDateString());
  const noClassToday = today.length === 0;
  const ongoing = stops.findIndex(({ start, end }) => start <= now && now < end);
  const next = stops.findIndex(({ start }) => start > now);
  const finished = !noClassToday && ongoing === -1 && next === -1;
  const target = ongoing !== -1 ? ongoing : next !== -1 ? next : Math.max(0, stops.length - 1);
  const minutes = stops[target] ? Math.ceil((stops[target].start.getTime() - now.getTime()) / 60_000) : Infinity;
  const state: TravelerState = noClassToday ? "sleeping" : finished ? "finished"
    : ongoing !== -1 ? "reading" : minutes <= 15 ? "hurry" : "idle";
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const date = stops[0]?.start;
  const label = finished ? "ĐÃ XONG" : !noClassToday ? `CA ${target + 1}/${stops.length}`
    : !date ? "HÔM NAY" : date.toDateString() === tomorrow.toDateString() ? "NGÀY MAI"
    : date.toLocaleDateString("vi-VN", { weekday: "long" }).toLocaleUpperCase("vi-VN");
  return {
    stops, target, state, label, noClassToday,
    windowStart: Math.max(0, Math.min(target - 1, stops.length - 3)),
    key: `${date?.toDateString() ?? now.toDateString()}:${stops.map(({ event }) => event.id).join(",")}`,
  };
}

function subscribeToVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

function isTabVisible() {
  return document.visibilityState === "visible";
}

interface ScheduleHeroProps {
  events: ScheduleEvent[];
  weekNumber: number;
  weekRange: string;
  onPreviousWeek: () => void;
  onNextWeek: () => void;
  onToday: () => void;
}

export default function ScheduleHero({
  events, weekNumber, weekRange, onPreviousWeek, onNextWeek, onToday,
}: ScheduleHeroProps) {
  const root = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [manualWindow, setManualWindow] = useState<{ key: string; start: number; until: number } | null>(null);
  const tabVisible = useSyncExternalStore(subscribeToVisibility, isTabVisible, () => false);
  const active = inView && tabVisible;

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!active) return;
    const update = () => setNow(new Date());
    const first = window.setTimeout(update, 0);
    const timer = window.setInterval(update, 1000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [active]);

  const board = now ? getScheduleBoard(events, now, weekNumber) : null;
  const currentStop = board?.stops.find(({ start, end }) => start <= now! && now! < end);
  const nextStop = board?.stops.find(({ start }) => start > now!);
  const windowStart = board && manualWindow?.key === board.key && manualWindow.until > now!.getTime()
    ? Math.min(manualWindow.start, Math.max(0, board.stops.length - 3)) : board?.windowStart ?? 0;
  const stops = board?.stops.slice(windowStart, windowStart + 3) ?? [];
  const hidden = board?.stops.filter((_, index) => index < windowStart || index >= windowStart + 3) ?? [];
  const hiddenFinished = hidden.filter(({ end }) => end <= now!).length;
  const hiddenUpcoming = hidden.length - hiddenFinished;
  const windowKey = `${board?.key}:${windowStart}`;
  const target = board?.state === "finished" ? stops.length - 1
    : board?.noClassToday ? 0 : (board?.target ?? 0) - windowStart;
  const speech = board?.state === "reading" ? "Đang học, cố lên!"
    : board?.state === "hurry" ? "Sắp vào học rồi, đi thôi!"
    : board?.state === "finished" ? "Xong tiết hôm nay rồi!"
    : board?.noClassToday ? "Hôm nay nghỉ, ngủ thêm chút"
    : "Chuẩn bị sách vở cho buổi tới nhé!";

  function scrollWindow(direction: number) {
    if (!board) return;
    setManualWindow({
      key: board.key,
      start: Math.max(0, Math.min(windowStart + direction, board.stops.length - 3)),
      until: Date.now() + 12_000,
    });
  }

  return (
    <header ref={root} className="sh-hero" data-active={active}>
      <span className="sh-corners" aria-hidden="true">
        {["tl", "tr", "bl", "br"].map((corner) => <span key={corner} className={`sh-corner sh-corner--${corner}`} />)}
      </span>
      <span className="sh-demo-dot" title="Dữ liệu mẫu" role="img" aria-label="Dữ liệu mẫu" />
      <div className="sh-intro">
        <div className="sh-titlebar">
          <span className="sh-logo" aria-hidden="true"><CalendarDays size={32} strokeWidth={2.2} /></span>
          <h1>Lịch <span>học</span></h1>
        </div>
        <div className="sh-week-copy">
          <p className="sh-week-range">Tuần {weekNumber} <span>· {weekRange}</span></p>
          {board?.noClassToday && stops.length > 0 && <span className="sh-rest-note">Hôm nay không có tiết</span>}
        </div>
        <div className="sh-week-controls" role="group" aria-label="Chọn tuần học">
          <button type="button" className="dash-btn dash-btn--sm" onClick={onPreviousWeek}>
            <ChevronLeft size={15} /><span>Tuần trước</span>
          </button>
          <button type="button" className="dash-btn dash-btn--sm dash-btn--primary sp-today-button" onClick={onToday}>
            Hôm nay
          </button>
          <button type="button" className="dash-btn dash-btn--sm" onClick={onNextWeek}>
            <span>Tuần sau</span><ChevronRight size={15} />
          </button>
        </div>
      </div>

      <div className="sh-mobile-summary" aria-label="Buổi học hiện tại và tiếp theo" aria-busy={now === null}>
        {[{ label: "Đang học", stop: currentStop }, { label: "Tiếp theo", stop: nextStop }].map(({ label, stop }) => {
          const detail = stop
            ? `${stop.event.courseName} · ${stop.event.startTime}–${stop.event.endTime} · ${stop.event.room}${label === "Tiếp theo" && board?.noClassToday ? ` · ${stop.start.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })}` : ""}`
            : now ? label === "Đang học" ? "Chưa vào ca" : "Chưa có buổi tiếp theo" : "Đang cập nhật…";
          return (
            <p key={label} title={`${label}: ${detail}`}>
              <strong>{label}:</strong>
              {stop ? (
                <span className="sh-mobile-line">
                  <span className="sh-mobile-course">{stop.event.courseName}</span>
                  <span aria-hidden="true">·</span><time dateTime={stop.start.toISOString()}>{stop.event.startTime}</time>
                  <span aria-hidden="true">·</span><span className="sh-mobile-room">{stop.event.room}</span>
                  {label === "Tiếp theo" && board?.noClassToday && <span className="sh-mobile-date">({stop.start.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })})</span>}
                </span>
              ) : <span>{detail}</span>}
            </p>
          );
        })}
      </div>

      <section className="sh-board" aria-labelledby="sh-board-title" aria-busy={now === null}>
        <div className="sh-board-header">
          <h2 id="sh-board-title"><TrainFront size={24} aria-hidden="true" /><span>BẢNG GIỜ</span></h2>
          <span className="sh-board-shift">{board?.label ?? "HÔM NAY"}</span>
          <time className="sh-board-clock" dateTime={now?.toISOString()} aria-label="Giờ hiện tại">
            {now ? [now.getHours(), now.getMinutes(), now.getSeconds()].map((part) => String(part).padStart(2, "0")).join(":") : "--:--:--"}
          </time>
          {board && board.stops.length > 3 && (
            <div className="sh-board-pager" role="group" aria-label="Xem các ca học">
              <button type="button" aria-label="Xem ca trước" disabled={windowStart === 0} onClick={() => scrollWindow(-1)}>▲</button>
              <button type="button" aria-label="Xem ca sau" disabled={windowStart >= board.stops.length - 3} onClick={() => scrollWindow(1)}>▼</button>
            </div>
          )}
        </div>
        <div className="sh-board-table" role="table" aria-label={`Lịch học · ${board?.label ?? "Đang cập nhật"}`} aria-rowcount={Math.max(3, board?.stops.length ?? 0) + 1}>
          <div className="sh-column-header sh-board-grid" role="row">
            <span role="columnheader">Thời gian</span><span role="columnheader">Học phần</span><span role="columnheader">Phòng</span>
            <span role="columnheader" className="sh-column-status">Trạng thái
              {hidden.length > 0 && <small>Đã xong {hiddenFinished} · còn {hiddenUpcoming}</small>}
            </span>
          </div>
          <div className="sh-board-body">
            <div className="sh-board-rows" role="rowgroup">
              {Array.from({ length: 3 }, (_, index) => {
                const stop = stops[index];
                if (!stop) return (
                  <div className="sh-board-row sh-board-row--empty" role="row" aria-rowindex={windowStart + index + 2} key={`empty-${index}`}>
                    <span role="cell" aria-colspan={4}>{index === 0 ? now ? "Hôm nay không có tiết" : "Đang cập nhật lịch…" : index === 1 && stops.length === 1 && now ? `${board?.noClassToday ? "Chỉ có" : "Hôm nay chỉ có"} 1 buổi` : ""}</span>
                  </div>
                );
                const { event, start, end } = stop;
                const ongoing = start <= now! && now! < end;
                const finished = end <= now!;
                const minutes = Math.ceil((start.getTime() - now!.getTime()) / 60_000);
                const status = finished ? "Đã kết thúc" : ongoing ? "Đang học"
                  : windowStart + index === board?.target && minutes <= 360
                    ? minutes < 60 ? `Còn ${minutes} phút` : `Còn ${Math.ceil(minutes / 60)} giờ` : "Sắp tới";
                const current = windowStart + index === board?.target;
                const progress = ongoing ? Math.min(100, Math.max(0, (now!.getTime() - start.getTime()) / (end.getTime() - start.getTime()) * 100)) : null;
                return (
                  <div key={`${event.id}-${start.getTime()}`} className={`sh-board-row sh-board-grid${current ? " sh-board-row--current" : ""}`}
                    role="row" aria-rowindex={windowStart + index + 2} aria-current={current ? "true" : undefined}>
                    <div role="cell">
                      <time key={`${windowKey}-${event.id}`} className="sh-flaps" dateTime={start.toISOString()} aria-label={event.startTime}>
                        {event.startTime.split("").map((digit, digitIndex) => (
                          <span className={`sh-flap${digit === ":" ? " sh-flap--colon" : ""}`} key={digitIndex} aria-hidden="true">
                            <span style={{ "--sh-flip-delay": `${(index * 5 + digitIndex) * 30}ms` } as CSSProperties}>{digit}</span>
                          </span>
                        ))}
                      </time>
                    </div>
                    <div className="sh-course" role="cell" title={event.courseName}>
                      <span>{event.courseName}</span>
                      {progress !== null && (
                        <div className="sh-progress" role="progressbar" aria-label={`Tiến độ buổi ${event.courseName}`}
                          aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
                          <span style={{ width: `${progress}%` }} />
                        </div>
                      )}
                    </div>
                    <span className="sh-room" role="cell" title={event.room}>{event.room}</span>
                    <div role="cell" className="sh-status-cell">
                      <span className={`sh-status sh-status--${finished ? "finished" : ongoing ? "ongoing" : "upcoming"}`}>{status}</span>
                    </div>
                  </div>
                );
              })}
            </div>
            {board && <FoxyTraveler state={board.state} target={target} stopCount={stops.length} speech={speech}
              active={active} visible={target >= 0 && target < 3}
              destinationKey={`${board.key}:${board.stops[board.target]?.event.id}:${windowStart}`} />}
          </div>
        </div>
      </section>
    </header>
  );
}

