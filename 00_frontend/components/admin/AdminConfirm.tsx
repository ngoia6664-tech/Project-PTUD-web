"use client";

import type { FormEvent, ReactNode } from "react";
import BottomSheet from "@/components/ui/BottomSheet";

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

export default function AdminConfirm({
  open,
  title,
  message,
  confirmLabel,
  reasonLabel,
  onConfirm,
  onClose,
}: AdminConfirmProps) {
  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const reason = String(new FormData(e.currentTarget).get("reason") ?? "").trim();
    if (reasonLabel && !reason) return;
    onConfirm(reason);
  }

  return (
    <BottomSheet open={open} onClose={onClose} title={title}>
      {open && (
        <form className="admin-dialog-form" onSubmit={handleSubmit}>
          <div className="admin-dialog-msg">{message}</div>
          {reasonLabel && (
            <label className="admin-field">
              <span className="admin-label">{reasonLabel} *</span>
              <textarea name="reason" rows={3} className="admin-textarea" required autoFocus />
            </label>
          )}
          <div className="admin-dialog-actions">
            <button type="button" className="admin-btn" onClick={onClose}>
              Hủy
            </button>
            <button type="submit" className="admin-btn admin-btn--primary" autoFocus={!reasonLabel}>
              {confirmLabel}
            </button>
          </div>
        </form>
      )}
    </BottomSheet>
  );
}
