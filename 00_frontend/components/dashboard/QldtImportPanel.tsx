"use client";

import { useId, useRef, useState, type ClipboardEvent, type FormEvent, type ReactNode } from "react";
import type { QldtImportResult } from "@/lib/classScheduleApi";

const MAX_CONTENT_LENGTH = 500_000;

interface QldtImportPanelProps {
  title: string;
  instructions: readonly [string, string, string];
  prefix: "sp" | "curr";
  onImport: (content: string) => Promise<QldtImportResult>;
  onImported: () => void;
  onBusyChange?: (busy: boolean) => void;
  disabled?: boolean;
  // Ô nhập thêm (vd khóa) hiện ngay trên nút Nhập; submitDisabled khóa nút khi ô đó chưa hợp lệ.
  extraFields?: ReactNode;
  submitDisabled?: boolean;
}

export default function QldtImportPanel({
  title,
  instructions,
  prefix,
  onImport,
  onImported,
  onBusyChange,
  disabled = false,
  extraFields,
  submitDisabled = false,
}: QldtImportPanelProps) {
  const id = useId();
  const [text, setText] = useState("");
  const [html, setHtml] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const busy = useRef(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<QldtImportResult | null>(null);

  function handlePaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const plain = event.clipboardData.getData("text/plain");
    const rich = event.clipboardData.getData("text/html");
    const tableHtml = /<table\b/i.test(rich) ? rich : null;
    event.preventDefault();
    setResult(null);
    if (Math.max(plain.length, (tableHtml ?? "").length) > MAX_CONTENT_LENGTH) {
      setError("Nội dung vượt quá 500.000 ký tự. Hãy sao chép phần dữ liệu ngắn hơn.");
      return;
    }
    // Chỉ giữ HTML làm dữ liệu gửi; ô nhập luôn hiển thị chữ, không dựng HTML từ clipboard.
    const visibleText = plain || (tableHtml
      ? new DOMParser().parseFromString(tableHtml, "text/html").body.textContent ?? ""
      : "");
    setText(visibleText);
    setHtml(tableHtml);
    setError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || disabled || submitDisabled) return;
    const content = html ?? text;
    if (!content.trim() || content.length > MAX_CONTENT_LENGTH) {
      setError(content.length > MAX_CONTENT_LENGTH ? "Nội dung vượt quá 500.000 ký tự." : "Hãy dán nội dung từ qldt trước khi nhập.");
      return;
    }
    busy.current = true;
    setSubmitting(true);
    onBusyChange?.(true);
    setError("");
    setResult(null);
    try {
      const imported = await onImport(content);
      setResult(imported);
      setHtml(null);
      setText("");
      onImported();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể nhập dữ liệu. Vui lòng thử lại.");
    } finally {
      busy.current = false;
      setSubmitting(false);
      onBusyChange?.(false);
    }
  }

  return (
    <form
      className={`${prefix}-import-panel`}
      onSubmit={handleSubmit}
      aria-labelledby={`${id}-title`}
      aria-busy={submitting}
    >
      <h2 id={`${id}-title`} className={`${prefix}-import-title`}>{title}</h2>
      <div id={`${id}-instructions`} className={`${prefix}-import-instructions`}>
        {instructions.map((line) => <p key={line}>{line}</p>)}
      </div>
      <label className={`${prefix}-import-label`} htmlFor={`${id}-content`}>Nội dung đã sao chép từ qldt</label>
      <textarea
        id={`${id}-content`}
        className={`${prefix}-import-textarea`}
        rows={6}
        value={text}
        disabled={submitting || disabled}
        aria-describedby={`${id}-instructions ${id}-limit`}
        aria-invalid={!!error}
        onPaste={handlePaste}
        onChange={(event) => {
          setText(event.target.value);
          setHtml(null);
          setResult(null);
          setError(event.target.value.length > MAX_CONTENT_LENGTH ? "Nội dung vượt quá 500.000 ký tự." : "");
        }}
      />
      <small id={`${id}-limit`}>Tối đa 500.000 ký tự. {html ? "Đã giữ bảng HTML từ clipboard để phân tích chính xác hơn." : ""}</small>
      {extraFields}
      <div>
        <button
          className={`${prefix}-import-submit`}
          type="submit"
          disabled={submitting || disabled || submitDisabled || !(html ?? text).trim() || (html ?? text).length > MAX_CONTENT_LENGTH}
        >
          {submitting ? "Đang nhập…" : "Nhập"}
        </button>
      </div>
      {error && <p className={`${prefix}-import-error`} role="alert">{error}</p>}
      {result && <p className={`${prefix}-import-result`} role="status">Đã nhập {result.inserted}, bỏ qua {result.skipped}</p>}
    </form>
  );
}
