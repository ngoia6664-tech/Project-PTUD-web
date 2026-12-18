"use client";

import type { ReactNode } from "react";
import "./stats-strip.css";

export interface StatsStripItem {
  id: string;
  label: string;
  tag: string;
  value: ReactNode;
  sub?: ReactNode;
  icon?: ReactNode;
  tone: "c1" | "c2" | "c3" | "c4" | "alert";
  tagAlt?: boolean;
  /** Có onClick thì thẻ thành nút bấm (vd: lọc danh sách tin) */
  onClick?: () => void;
  active?: boolean;
}

interface StatsStripProps {
  items: StatsStripItem[];
  ariaLabel: string;
  loading?: boolean;
  compact?: boolean;
}

/** Dải 4 thẻ số liệu pastel Neo-brutalism dùng chung cho Tin tức, Lịch học... */
export default function StatsStrip({
  items,
  ariaLabel,
  loading = false,
  compact = false,
}: StatsStripProps) {
  return (
    <section
      className={`dash-stats-strip ${compact ? "dash-stats-strip--compact" : ""}`}
      aria-label={ariaLabel}
      aria-busy={loading}
    >
      {items.map((item) => {
        const body = (
          <>
            <span
              className={`dash-strip-tag ${item.tagAlt ? "dash-strip-tag--alt" : ""}`}
            >
              {item.tag}
            </span>
            <div className="dash-strip-val">
              {loading ? (
                <span className="dash-strip-skel" aria-hidden="true" />
              ) : (
                item.value
              )}
            </div>
            <div className="dash-strip-meta">
              <span className="dash-strip-head">
                {item.icon}
                {item.label}
              </span>
              {item.sub && !loading && (
                <span className="dash-strip-sub">{item.sub}</span>
              )}
            </div>
          </>
        );
        const cls = `dash-strip-card dash-strip-card--${item.tone}`;
        return item.onClick ? (
          <button
            key={item.id}
            type="button"
            className={`${cls} is-clickable${item.active ? " is-active" : ""}`}
            onClick={item.onClick}
            aria-pressed={item.active ?? false}
          >
            {body}
          </button>
        ) : (
          <div key={item.id} className={cls}>
            {body}
          </div>
        );
      })}
    </section>
  );
}
