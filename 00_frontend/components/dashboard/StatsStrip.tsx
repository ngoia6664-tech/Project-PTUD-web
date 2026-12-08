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
      {items.map((item) => (
        <div
          key={item.id}
          className={`dash-strip-card dash-strip-card--${item.tone}`}
        >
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
        </div>
      ))}
    </section>
  );
}
