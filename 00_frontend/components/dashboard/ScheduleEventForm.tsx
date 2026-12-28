"use client";

import { useState } from "react";
import { AlertCircle, AlertTriangle, PlusSquare, Save } from "lucide-react";
import KmaSelect from "@/components/ui/KmaSelect";
import { ApiError } from "@/lib/api";
import {
  extractScheduleConflicts,
  extractScheduleFieldErrors,
  formatYmdToDmy,
  type ApiScheduleItem,
  type ScheduleDayOfWeek,
  type ScheduleFieldErrors,
  type ScheduleFieldName,
  type ScheduleItemEvent,
  type SchedulePayload,
} from "@/lib/scheduleApi";
import { KMA_PERIOD_SLOTS, WEEK_DAYS, type WeekDay } from "@/lib/mock/dashboard";

/**
 * Form thêm / chỉnh sửa buổi học nối trực tiếp với API /schedules.
 * - Hỗ trợ chọn Thứ (2–6), Tiết bắt đầu/kết thúc (1–12), Hiệu lực từ/đến (YYYY-MM-DD), Phòng, Ghi chú.
 * - Hiển thị cảnh báo trùng giờ và hiển thị lỗi 400 từ backend ngay dưới từng ô.
 */

export interface ScheduleWeekDayOption {
  day: WeekDay;
  label: string;
  short: string;
  dateHint: string;
  iso: string;
}

interface ScheduleEventFormProps {
  weekDays: ScheduleWeekDayOption[];
  initialEvent: ScheduleItemEvent | null;
  existingEvents: ScheduleItemEvent[];
  defaultValidFrom: string;
  defaultValidTo: string;
  onSubmit: (payload: SchedulePayload) => Promise<void>;
  onCancelEdit: () => void;
}

const BACKEND_PERIOD_SLOTS = KMA_PERIOD_SLOTS.filter((p) => p.period <= 12);

export default function ScheduleEventForm({
  weekDays,
  initialEvent,
  existingEvents,
  defaultValidFrom,
  defaultValidTo,
  onSubmit,
  onCancelEdit,
}: ScheduleEventFormProps) {
  const [subject, setSubject] = useState(initialEvent?.courseName ?? "");
  const [dayOfWeek, setDayOfWeek] = useState<ScheduleDayOfWeek>(
    (initialEvent?.dayOfWeek as ScheduleDayOfWeek | undefined) ?? 2,
  );
  const [startPeriod, setStartPeriod] = useState<number>(
    initialEvent?.startPeriod ?? 1,
  );
  const [endPeriod, setEndPeriod] = useState<number>(
    initialEvent?.endPeriod ?? 3,
  );
  const [validFrom, setValidFrom] = useState<string>(
    initialEvent?.validFrom ?? defaultValidFrom,
  );
  const [validTo, setValidTo] = useState<string>(
    initialEvent?.validTo ?? defaultValidTo,
  );
  const [room, setRoom] = useState(initialEvent?.rawRoom ?? "");
  const [note, setNote] = useState(initialEvent?.rawNote ?? "");

  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<ScheduleFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [conflictMessage, setConflictMessage] = useState<string | null>(null);
  const [serverConflicts, setServerConflicts] = useState<ApiScheduleItem[]>([]);
  // Chỉ cảnh báo trùng khi người dùng đã chỉnh ô nào đó: form mới mở (hoặc vừa lưu xong) mang mặc định T2 tiết 1–3, dễ trùng buổi vừa lưu
  const [touched, setTouched] = useState(Boolean(initialEvent));

  function clearFieldError(field: ScheduleFieldName) {
    setTouched(true);
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (formError) setFormError(null);
    if (
      field === "day_of_week" ||
      field === "start_period" ||
      field === "end_period" ||
      field === "valid_from" ||
      field === "valid_to"
    ) {
      if (conflictMessage) setConflictMessage(null);
      if (serverConflicts.length > 0) setServerConflicts([]);
    }
  }

  const overlapping = existingEvents.filter((ev) => {
    if (initialEvent && ev.id === initialEvent.id) return false;
    if (ev.dayOfWeek !== dayOfWeek) return false;
    const periodOverlap =
      startPeriod <= ev.endPeriod && endPeriod >= ev.startPeriod;
    if (!periodOverlap) return false;
    if (validFrom && validTo && ev.validFrom && ev.validTo) {
      return validFrom <= ev.validTo && validTo >= ev.validFrom;
    }
    return true;
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setFieldErrors({});
    setFormError(null);
    setConflictMessage(null);
    setServerConflicts([]);

    const payload: SchedulePayload = {
      subject: subject.trim(),
      room: room.trim() !== "" ? room.trim() : null,
      start_period: startPeriod,
      end_period: endPeriod,
      day_of_week: dayOfWeek,
      valid_from: validFrom,
      valid_to: validTo,
      note: note.trim() !== "" ? note.trim() : null,
    };

    try {
      await onSubmit(payload);
      if (!initialEvent) {
        setSubject("");
        setRoom("");
        setNote("");
        setTouched(false);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return;
      }
      if (err instanceof ApiError && err.status === 409) {
        const conflicts = extractScheduleConflicts(err);
        setServerConflicts(conflicts);
        setConflictMessage(
          err.message ||
            "Lịch học bị trùng khung giờ với lịch đã có. Vui lòng chọn lại thời gian khác.",
        );
        return;
      }
      const extracted = extractScheduleFieldErrors(err);
      if (Object.keys(extracted).length > 0) {
        setFieldErrors(extracted);
        if (err instanceof ApiError && err.message) {
          setFormError(err.message);
        }
      } else {
        setFormError(
          err instanceof Error && err.message
            ? err.message
            : "Không thể lưu lịch học. Vui lòng thử lại.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  function renderFieldError(field: ScheduleFieldName) {
    const msgs = fieldErrors[field];
    if (!msgs || msgs.length === 0) return null;
    return (
      <span className="sp-field-error" role="alert">
        {msgs.join(" ")}
      </span>
    );
  }

  return (
    <form className="dash-card sp-event-form" onSubmit={handleSubmit} noValidate>
      <h3 className="dash-card-title">
        <PlusSquare size={18} />
        {initialEvent ? "Chỉnh sửa buổi học" : "Thêm buổi học mới"}
      </h3>

      {formError && (
        <div className="sp-form-error" role="alert">
          <AlertCircle size={16} style={{ flex: "none", marginTop: 1 }} />
          <span>{formError}</span>
        </div>
      )}

      {conflictMessage && (
        <div
          className="sp-form-conflict sp-form-conflict--blocked"
          role="alert"
        >
          <div className="sp-conflict-heading">
            <AlertTriangle size={16} style={{ flex: "none", marginTop: 1 }} />
            <strong>{conflictMessage}</strong>
          </div>
          {serverConflicts.length > 0 && (
            <ul className="sp-conflict-list">
              {serverConflicts.map((c) => {
                const dayLabel =
                  WEEK_DAYS.find((d) => d.day === c.day_of_week)?.label ??
                  `Thứ ${c.day_of_week}`;
                const periodText =
                  c.start_period === c.end_period
                    ? `Tiết ${c.start_period}`
                    : `Tiết ${c.start_period}–${c.end_period}`;
                const validRange = `${formatYmdToDmy(c.valid_from)} – ${formatYmdToDmy(c.valid_to)}`;
                return (
                  <li key={c.id} className="sp-conflict-item">
                    <strong>{c.subject}</strong>
                    <span>
                      {dayLabel} · {periodText} · Hiệu lực {validRange}
                      {c.room ? ` · Phòng ${c.room}` : ""}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {!conflictMessage && touched && overlapping.length > 0 && (
        <div className="sp-form-conflict" role="status">
          <AlertTriangle size={16} style={{ flex: "none", marginTop: 1 }} />
          <span>
            Gợi ý: khung giờ này đang trùng với{" "}
            <strong>{overlapping[0].courseName}</strong>. Vui lòng kiểm tra lại
            thứ, tiết hoặc ngày hiệu lực.
          </span>
        </div>
      )}

      <label className="dash-field">
        <span className="dash-label">Môn học / Tên buổi học</span>
        <input
          id="schedule-event-title"
          type="text"
          className={`dash-input${fieldErrors.subject ? " sp-input-error" : ""}`}
          placeholder="Ví dụ: Mật mã học ứng dụng"
          maxLength={50}
          value={subject}
          onChange={(e) => {
            setSubject(e.target.value);
            clearFieldError("subject");
          }}
          aria-invalid={Boolean(fieldErrors.subject)}
        />
        {renderFieldError("subject")}
      </label>

      <div className="dash-form-grid">
        <div className="dash-field">
          <label className="dash-label" htmlFor="schedule-day">Thứ (T2 – T6)</label>
          <KmaSelect
            id="schedule-day"
            ariaLabel="Thứ (T2 – T6)"
            value={String(dayOfWeek)}
            options={weekDays.map((d) => ({ value: String(d.day), label: `${d.label} (${d.dateHint})` }))}
            onChange={(value) => {
              setDayOfWeek(Number(value) as ScheduleDayOfWeek);
              clearFieldError("day_of_week");
            }}
            invalid={Boolean(fieldErrors.day_of_week)}
          />
          {renderFieldError("day_of_week")}
        </div>

        <label className="dash-field">
          <span className="dash-label">Phòng học</span>
          <input
            type="text"
            className={`dash-input${fieldErrors.room ? " sp-input-error" : ""}`}
            placeholder="TA2-304 / Thư viện"
            maxLength={50}
            value={room}
            onChange={(e) => {
              setRoom(e.target.value);
              clearFieldError("room");
            }}
            aria-invalid={Boolean(fieldErrors.room)}
          />
          {renderFieldError("room")}
        </label>

        <div className="dash-field">
          <label className="dash-label" htmlFor="schedule-start">Tiết bắt đầu (1–12)</label>
          <KmaSelect
            id="schedule-start"
            ariaLabel="Tiết bắt đầu (1–12)"
            value={String(startPeriod)}
            options={BACKEND_PERIOD_SLOTS.map((p) => ({ value: String(p.period), label: `Tiết ${p.period} (${p.start})` }))}
            onChange={(value) => {
              setStartPeriod(Number(value));
              clearFieldError("start_period");
              clearFieldError("end_period");
            }}
            invalid={Boolean(fieldErrors.start_period)}
          />
          {renderFieldError("start_period")}
        </div>

        <div className="dash-field">
          <label className="dash-label" htmlFor="schedule-end">Tiết kết thúc (1–12)</label>
          <KmaSelect
            id="schedule-end"
            ariaLabel="Tiết kết thúc (1–12)"
            value={String(endPeriod)}
            options={BACKEND_PERIOD_SLOTS.map((p) => ({ value: String(p.period), label: `Tiết ${p.period} (${p.end})` }))}
            onChange={(value) => {
              setEndPeriod(Number(value));
              clearFieldError("end_period");
              clearFieldError("start_period");
            }}
            invalid={Boolean(fieldErrors.end_period)}
          />
          {renderFieldError("end_period")}
        </div>

        <label className="dash-field">
          <span className="dash-label">Hiệu lực từ</span>
          <input
            type="date"
            className={`dash-input${fieldErrors.valid_from ? " sp-input-error" : ""}`}
            value={validFrom}
            onChange={(e) => {
              setValidFrom(e.target.value);
              clearFieldError("valid_from");
              clearFieldError("valid_to");
            }}
            aria-invalid={Boolean(fieldErrors.valid_from)}
          />
          {renderFieldError("valid_from")}
        </label>

        <label className="dash-field">
          <span className="dash-label">Hiệu lực đến</span>
          <input
            type="date"
            className={`dash-input${fieldErrors.valid_to ? " sp-input-error" : ""}`}
            value={validTo}
            onChange={(e) => {
              setValidTo(e.target.value);
              clearFieldError("valid_to");
              clearFieldError("valid_from");
            }}
            aria-invalid={Boolean(fieldErrors.valid_to)}
          />
          {renderFieldError("valid_to")}
        </label>
      </div>

      <label className="dash-field">
        <span className="dash-label">Ghi chú</span>
        <textarea
          rows={2}
          className={`dash-input sp-textarea${fieldErrors.note ? " sp-input-error" : ""}`}
          placeholder="Ghi chú thêm (ví dụ: Mang laptop, nộp bài lab...)"
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            clearFieldError("note");
          }}
          aria-invalid={Boolean(fieldErrors.note)}
        />
        {renderFieldError("note")}
      </label>

      <div className="sp-form-actions">
        {initialEvent && (
          <button
            type="button"
            className="dash-btn dash-btn--sm"
            onClick={onCancelEdit}
            disabled={submitting}
          >
            Hủy
          </button>
        )}
        <button
          type="submit"
          className="dash-btn dash-btn--primary dash-btn--sm"
          disabled={submitting}
        >
          <Save size={14} />
          {submitting
            ? "Đang lưu..."
            : initialEvent
              ? "Lưu thay đổi"
              : "Lưu buổi học"}
        </button>
      </div>
    </form>
  );
}
