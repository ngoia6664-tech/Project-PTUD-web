"use client";

import { useEffect, useRef, type FormEvent, type ReactNode } from "react";
import BottomSheet from "@/components/ui/BottomSheet";

/**
 * Đưa focus vào ô đầu tiên của form trong dialog (hoặc phần tử có data-autofocus).
 * BottomSheet gọi showModal sau khi con đã gắn nên phải chờ một khung hình,
 * nếu không trình duyệt sẽ đặt focus vào nút Đóng.
 */
export function useDialogFocus<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      ref.current
        ?.querySelector<HTMLElement>("[data-autofocus], input:not([type=hidden]), textarea")
        ?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, []);
  return ref;
}

/**
 * Hộp thoại xác nhận dùng chung cho admin (khóa, đổi vai, xóa, từ chối).
 * Cùng một kiểu dialog với form soạn/sửa: BottomSheet, mở giữa màn.
 * Có reasonLabel thì bắt buộc nhập lý do (vd từ chối tài liệu).
 */
interface AdminConfirmProps {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  reasonLabel?: string;
  busy?: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}

export default function AdminConfirm({
  open,
  title,
  busy = false,
  onClose,
  ...rest
}: AdminConfirmProps) {
  function handleClose() {
    if (busy) return;
    onClose();
  }

  return (
    <BottomSheet open={open} onClose={handleClose} title={title}>
      {open && <ConfirmForm onClose={handleClose} busy={busy} {...rest} />}
    </BottomSheet>
  );
}

function ConfirmForm({
  message,
  confirmLabel,
  reasonLabel,
  busy = false,
  onConfirm,
  onClose,
}: Omit<AdminConfirmProps, "open" | "title">) {
  const formRef = useDialogFocus<HTMLFormElement>();

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const reason = String(new FormData(e.currentTarget).get("reason") ?? "").trim();
    if (reasonLabel && !reason) return;
    onConfirm(reason);
  }

  return (
    <form ref={formRef} className="admin-dialog-form" onSubmit={handleSubmit}>
      <div className="admin-dialog-msg">{message}</div>
      {reasonLabel && (
        <label className="admin-field">
          <span className="admin-label">{reasonLabel} *</span>
          <textarea
            name="reason"
            rows={3}
            className="admin-textarea"
            required
            disabled={busy}
          />
        </label>
      )}
      <div className="admin-dialog-actions">
        {/* Không có ô nhập thì focus vào Hủy: Enter vô tình không gây thao tác nguy hiểm */}
        <button
          type="button"
          className="admin-btn"
          onClick={onClose}
          disabled={busy}
          data-autofocus={reasonLabel ? undefined : true}
        >
          Hủy
        </button>
        <button type="submit" className="admin-btn admin-btn--primary" disabled={busy}>
          {busy ? "Đang xử lý..." : confirmLabel}
        </button>
      </div>
    </form>
  );
}
