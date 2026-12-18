"use client";

import { useState, type FormEvent } from "react";
import KmaSelect from "@/components/ui/KmaSelect";
import { useDialogFocus } from "@/components/admin/AdminConfirm";
import {
  CLASS_NOTICE_LABELS,
  type ClassNoticeInput,
  type ClassNoticeType,
} from "@/lib/classNoticeApi";

/**
 * Form tạo thông báo nghỉ học / đổi phòng / học bù cho một lớp.
 * Quy tắc giống backend: học bù cần tiết + phòng, đổi phòng cần phòng, nghỉ học không bắt buộc.
 */
interface AdminMakeupNoticeFormProps {
  classNames: string[];
  busy: boolean;
  onSubmit: (input: ClassNoticeInput) => void;
  onCancel: () => void;
}

const TYPE_OPTIONS = (Object.keys(CLASS_NOTICE_LABELS) as ClassNoticeType[]).map((value) => ({
  value,
  label: CLASS_NOTICE_LABELS[value],
}));

function todayIso() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function AdminMakeupNoticeForm({ classNames, busy, onSubmit, onCancel }: AdminMakeupNoticeFormProps) {
  const formRef = useDialogFocus<HTMLFormElement>();
  const [className, setClassName] = useState(classNames[0] ?? "");
  const [noticeType, setNoticeType] = useState<ClassNoticeType>("cancel");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const subject = String(data.get("subject") ?? "").trim();
    const date = String(data.get("date") ?? "");
    const startRaw = String(data.get("start") ?? "").trim();
    const endRaw = String(data.get("end") ?? "").trim();
    const room = String(data.get("room") ?? "").trim();
    const note = String(data.get("note") ?? "").trim();
    const start = startRaw ? Number(startRaw) : null;
    const end = endRaw ? Number(endRaw) : null;

    if (!className) return setError("Chọn lớp nhận thông báo.");
    if (!subject || subject.length > 200) return setError("Môn học phải có từ 1 đến 200 ký tự.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError("Chọn ngày áp dụng.");
    for (const p of [start, end]) {
      if (p !== null && (!Number.isInteger(p) || p < 1 || p > 16)) return setError("Tiết học phải là số từ 1 đến 16.");
    }
    if ((start === null) !== (end === null)) return setError("Nhập đủ tiết bắt đầu và tiết kết thúc.");
    if (start !== null && end !== null && end < start) return setError("Tiết kết thúc phải từ tiết bắt đầu trở đi.");
    if (noticeType === "makeup" && (start === null || !room)) return setError("Học bù cần có tiết và phòng.");
    if (noticeType === "room_change" && !room) return setError("Đổi phòng cần nhập phòng mới.");
    setError(null);
    onSubmit({
      class_name: className,
      subject_name: subject,
      notice_type: noticeType,
      notice_date: date,
      start_period: start,
      end_period: end,
      room: room || null,
      note: note || null,
    });
  }

  return (
    <form ref={formRef} className="admin-dialog-form" onSubmit={handleSubmit} noValidate aria-busy={busy}>
      {error && <div className="admin-toast" role="alert">{error}</div>}
      <div className="admin-field">
        <span className="admin-label">Lớp *</span>
        <KmaSelect
          ariaLabel="Lớp nhận thông báo"
          value={className}
          onChange={setClassName}
          options={classNames.map((name) => ({ value: name, label: name }))}
          disabled={busy}
        />
      </div>
      <div className="admin-field">
        <span className="admin-label">Loại thông báo *</span>
        <KmaSelect ariaLabel="Loại thông báo" value={noticeType} onChange={setNoticeType} options={TYPE_OPTIONS} disabled={busy} />
      </div>
      <label className="admin-field">
        <span className="admin-label">Môn học *</span>
        <input name="subject" className="admin-input" maxLength={200} placeholder="VD: Lập trình Python" disabled={busy} />
      </label>
      <label className="admin-field">
        <span className="admin-label">Ngày áp dụng *</span>
        <input name="date" type="date" className="admin-input" defaultValue={todayIso()} disabled={busy} />
      </label>
      <div className="admin-form-grid">
        <label className="admin-field">
          <span className="admin-label">Từ tiết{noticeType === "makeup" ? " *" : ""}</span>
          <input name="start" type="number" min={1} max={16} className="admin-input" disabled={busy} />
        </label>
        <label className="admin-field">
          <span className="admin-label">Đến tiết{noticeType === "makeup" ? " *" : ""}</span>
          <input name="end" type="number" min={1} max={16} className="admin-input" disabled={busy} />
        </label>
      </div>
      <label className="admin-field">
        <span className="admin-label">Phòng{noticeType === "cancel" ? "" : " *"}</span>
        <input name="room" className="admin-input" maxLength={50} placeholder="VD: TA1-604" disabled={busy} />
      </label>
      <label className="admin-field">
        <span className="admin-label">Ghi chú</span>
        <textarea name="note" className="admin-textarea" rows={3} maxLength={500} placeholder="Lý do, yêu cầu mang theo..." disabled={busy} />
      </label>
      <div className="admin-dialog-actions">
        <button type="button" className="admin-btn" disabled={busy} onClick={onCancel}>Hủy</button>
        <button type="submit" className="admin-btn admin-btn--primary" disabled={busy}>
          {busy ? "Đang lưu..." : "Đăng thông báo"}
        </button>
      </div>
    </form>
  );
}
