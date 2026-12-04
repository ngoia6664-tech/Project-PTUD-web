"use client";

import { RefreshCw } from "lucide-react";
import "./data-states-pixel.css";

/**
 * Các thành phần trạng thái dữ liệu dùng chung cho cả khu sinh viên (/dashboard)
 * và khu quản trị (/admin), kích hoạt qua `?demo=loading|empty|error` hoặc khi lọc rỗng.
 */

/** Một <img> duy nhất, lazy; trang trí nên alt rỗng. */
function StateFoxy({ frame, bubble }: { frame: string; bubble?: "!" | "?" }) {
  return (
    <span className="kma-sx-art" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/foxy/frames/${frame}.webp`} alt="" loading="lazy" decoding="async" draggable={false} />
      {bubble && <span className="kma-sx-bubble">{bubble}</span>}
    </span>
  );
}

function SkeletonWrap({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="kma-sx-skel" role="status" aria-busy="true" aria-label={label}>
      <div className="kma-sx-skel-note" aria-hidden="true">
        <span className="kma-sx-art kma-sx-art--sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/foxy/frames/read/01.webp" alt="" loading="lazy" decoding="async" draggable={false} />
        </span>
        <span>{label}</span>
      </div>
      {children}
    </div>
  );
}

interface DataSkeletonProps {
  variant?: "cards" | "list" | "table" | "schedule";
  count?: number;
}

export function DataSkeleton({
  variant = "cards",
  count = 4,
}: DataSkeletonProps) {
  const items = Array.from({ length: count }, (_, i) => i);
  const label = {
    table: "Đang tải bảng dữ liệu",
    schedule: "Đang tải thời khóa biểu",
    list: "Đang tải danh sách",
    cards: "Đang tải dữ liệu",
  }[variant];
  return <SkeletonWrap label={label}>{renderSkeleton(variant, items)}</SkeletonWrap>;
}

function renderSkeleton(variant: NonNullable<DataSkeletonProps["variant"]>, items: number[]) {

  if (variant === "table") {
    return (
      <div className="kma-skeleton-card">
        <div className="kma-skeleton-line kma-skeleton-line--short" />
        {items.map((idx) => (
          <div key={idx} className="kma-skeleton-row">
            <div className="kma-skeleton-line" />
            <div className="kma-skeleton-line" />
            <div className="kma-skeleton-line kma-skeleton-line--short" />
            <div className="kma-skeleton-line" />
          </div>
        ))}
      </div>
    );
  }

  if (variant === "schedule") {
    return (
      <div className="kma-skeleton-card">
        <div className="kma-skeleton-line kma-skeleton-line--short" />
        <div className="kma-skeleton-grid">
          {items.map((idx) => (
            <div key={idx} className="kma-skeleton-block" />
          ))}
        </div>
      </div>
    );
  }

  if (variant === "list") {
    return (
      <div className="kma-skeleton-list">
        {items.map((idx) => (
          <div key={idx} className="kma-skeleton-card">
            <div className="kma-skeleton-line kma-skeleton-line--title" />
            <div className="kma-skeleton-line" />
            <div className="kma-skeleton-line kma-skeleton-line--short" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="kma-skeleton-grid">
      {items.map((idx) => (
        <div key={idx} className="kma-skeleton-card">
          <div className="kma-skeleton-line kma-skeleton-line--short" />
          <div className="kma-skeleton-line kma-skeleton-line--title" />
          <div className="kma-skeleton-line" />
          <div className="kma-skeleton-line kma-skeleton-line--short" />
        </div>
      ))}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="kma-state-box kma-sx" role="status">
      <StateFoxy frame="sleep/01" />
      <h3 className="kma-state-title">{title}</h3>
      <p className="kma-state-desc">{description}</p>
      {actionLabel && onAction && (
        <button type="button" className="kma-state-btn" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry: () => void;
}

export function ErrorState({
  title = "Không thể tải dữ liệu",
  message = "Đã xảy ra sự cố kết nối tạm thời. Vui lòng thử tải lại dữ liệu.",
  onRetry,
}: ErrorStateProps) {
  return (
    <div className="kma-state-box kma-state-box--error kma-sx" role="alert">
      <StateFoxy frame="stand-read/01" bubble="!" />
      <h3 className="kma-state-title">{title}</h3>
      <p className="kma-state-desc">{message}</p>
      <button type="button" className="kma-state-btn" onClick={onRetry}>
        <RefreshCw size={15} />
        Thử lại
      </button>
    </div>
  );
}
