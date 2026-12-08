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
  onConfirm: (reason: string) => void;
  onClose: () => void;
}

export default function AdminConfirm({ open, title, onClose, ...rest }: AdminConfirmProps) {
  return (
    <BottomSheet open={open} onClose={onClose} title={title}>
      {open && <ConfirmForm onClose={onClose} {...rest} />}
    </BottomSheet>
  );
}

function ConfirmForm({
  message,
  confirmLabel,
  reasonLabel,
  onConfirm,
  onClose,
}: Omit<AdminConfirmProps, "open" | "title">) {
  const formRef = useDialogFocus<HTMLFormElement>();

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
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
          <textarea name="reason" rows={3} className="admin-textarea" required />
        </label>
      )}
      <div className="admin-dialog-actions">
        {/* Không có ô nhập thì focus vào Hủy: Enter vô tình không gây thao tác nguy hiểm */}
        <button type="button" className="admin-btn" onClick={onClose} data-autofocus={reasonLabel ? undefined : true}>
          Hủy
        </button>
        <button type="submit" className="admin-btn admin-btn--primary">
          {confirmLabel}
        </button>
      </div>
    </form>
  );
}
