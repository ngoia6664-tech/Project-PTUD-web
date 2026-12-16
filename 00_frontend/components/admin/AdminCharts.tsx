"use client";

import { useState } from "react";
import AnimatedNumber from "@/components/ui/AnimatedNumber";
import { useInViewOnce } from "@/components/ui/useInViewOnce";
import type {
  CategoryDistributionPoint,
  MonthlyGrowthPoint,
} from "@/lib/mock/admin";

/**
 * 2 biểu đồ thống kê thuần (không thư viện ngoài) theo phong cách Neo-brutalism:
 * 1. "Người dùng mới 6 tháng gần đây": chuyển đổi hiển thị Cột / Đường, cột đỉnh nhấn đỏ rượu.
 * 2. "Tài liệu theo khối ngành": donut viền dày 3px + thanh phân bổ góc vuông.
 */

interface AdminChartsProps {
  growth: MonthlyGrowthPoint[];
  distribution: CategoryDistributionPoint[];
}

const NEO_PALETTE = [
  "var(--admin-ink)",
  "var(--admin-c1)",
  "var(--admin-c3)",
  "var(--admin-c4)",
];

export default function AdminCharts({
  growth,
  distribution,
}: AdminChartsProps) {
  const { ref: sectionRef, inView } = useInViewOnce<HTMLElement>(0.15);
  const [chartView, setChartView] = useState<"bar" | "line">("bar");

  const maxNewUsers = Math.max(...growth.map((g) => g.newUsers), 1);
  const totalDocs = distribution.reduce((sum, d) => sum + d.count, 0);
  const safeTotalDocs = totalDocs || 1;

  // Tọa độ biểu đồ đường cho 6 tháng
  const svgW = 480;
  const padL = 32;
  const padR = 32;
  const padT = 26;
  const baseY = 148;
  const stepX = growth.length > 1 ? (svgW - padL - padR) / (growth.length - 1) : 0;

  const linePoints = growth.map((point, idx) => {
    const x = padL + idx * stepX;
    const y = baseY - (point.newUsers / maxNewUsers) * (baseY - padT);
    const isPeak = point.newUsers > 0 && point.newUsers === maxNewUsers;
    return { ...point, x, y, isPeak };
  });

  const polylineStr = linePoints.map((p) => `${p.x},${p.y}`).join(" ");

  // Tính từng cung tròn donut từ dữ liệu
  const segments = distribution.reduce<
    {
      label: string;
      count: number;
      color: string;
      percent: number;
      offset: number;
    }[]
  >((acc, item, index) => {
    const prevEnd =
      acc.length > 0
        ? acc[acc.length - 1].offset + acc[acc.length - 1].percent
        : 0;
    const percent = (item.count / safeTotalDocs) * 100;
    acc.push({
      ...item,
      color: NEO_PALETTE[index % NEO_PALETTE.length],
      percent,
      offset: prevEnd,
    });
    return acc;
  }, []);

  return (
    <section
      ref={sectionRef}
      className="admin-charts-grid"
      aria-label="Biểu đồ thống kê hệ thống"
    >
      {/* Biểu đồ 1: Người dùng mới 6 tháng (Cột / Đường) */}
      <article className="admin-card">
        <div className="admin-card-head">
          <h2 className="admin-card-title">Người dùng mới 6 tháng gần đây</h2>

          <div className="admin-chart-toggle" role="group" aria-label="Chế độ biểu đồ">
            <button
              type="button"
              className={`admin-chart-toggle-btn ${chartView === "bar" ? "is-active" : ""}`}
              onClick={() => setChartView("bar")}
              aria-pressed={chartView === "bar"}
            >
              Cột
            </button>
            <button
              type="button"
              className={`admin-chart-toggle-btn ${chartView === "line" ? "is-active" : ""}`}
              onClick={() => setChartView("line")}
              aria-pressed={chartView === "line"}
            >
              Đường
            </button>
          </div>
        </div>

        {chartView === "bar" ? (
          <div
            className="admin-bar-chart"
            role="img"
            aria-label="Biểu đồ cột người dùng mới 6 tháng gần đây"
          >
            {growth.map((point, index) => {
              const barHeightPx =
                point.newUsers === 0
                  ? 4
                  : Math.max(
                      14,
                      Math.round((point.newUsers / maxNewUsers) * 114),
                    );
              const isPeak = point.newUsers > 0 && point.newUsers === maxNewUsers;
              return (
                <div
                  key={point.month}
                  className={`admin-bar-col ${isPeak ? "is-peak" : ""}`}
                  title={`${point.month}: ${point.newUsers} người dùng mới`}
                >
                  <div className="admin-bar-plot">
                    <em className="admin-bar-val admin-num">{point.newUsers}</em>
                    <div
                      className="admin-bar-rect"
                      style={{
                        height: inView ? `${barHeightPx}px` : "0px",
                        animationDelay: `${index * 70}ms`,
                      }}
                    />
                  </div>
                  <div className="admin-bar-label">{point.month}</div>
                </div>
              );
            })}
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${svgW} 184`}
            className="admin-line-svg"
            role="img"
            aria-label="Biểu đồ đường xu hướng người dùng mới 6 tháng gần đây"
          >
            {[0, 0.33, 0.66, 1].map((ratio) => {
              const y = baseY - ratio * (baseY - padT);
              return (
                <line
                  key={ratio}
                  x1="0"
                  x2={svgW}
                  y1={y}
                  y2={y}
                  className="admin-line-grid"
                />
              );
            })}

            <line x1="0" x2={svgW} y1={baseY} y2={baseY} className="admin-line-base" />

            {polylineStr && (
              <polyline points={polylineStr} className="admin-line-path" />
            )}

            {linePoints.map((pt) => (
              <g key={pt.month}>
                <rect
                  x={pt.x - 6}
                  y={pt.y - 6}
                  width="12"
                  height="12"
                  className={`admin-line-pt ${pt.isPeak ? "admin-line-pt--peak" : ""}`}
                />
                <text x={pt.x} y={pt.y - 13} textAnchor="middle" className="admin-line-val admin-num">
                  {pt.newUsers}
                </text>
                <text x={pt.x} y={baseY + 22} textAnchor="middle" className="admin-line-axis">
                  {pt.month}
                </text>
              </g>
            ))}
          </svg>
        )}
      </article>

      {/* Biểu đồ 2: Donut phân bổ tài liệu theo khối ngành */}
      <article className="admin-card">
        <div className="admin-card-head">
          <h2 className="admin-card-title">Tài liệu theo khối ngành</h2>
          <span className="admin-badge admin-badge--gold admin-num">
            {totalDocs.toLocaleString("vi-VN")} tài liệu
          </span>
        </div>

        <div className="admin-donut-layout">
          <div className="admin-donut-wrap">
            <svg viewBox="0 0 120 120" width="130" height="130" aria-hidden="true">
              {segments.map((seg, idx) => (
                <circle
                  key={seg.label}
                  cx="60"
                  cy="60"
                  r="45"
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="26"
                  pathLength={100}
                  strokeDasharray={`${seg.percent} 100`}
                  strokeDashoffset={inView ? -seg.offset : 100}
                  transform="rotate(-90 60 60)"
                  className="kma-svg-arc"
                  style={{ transitionDelay: `${idx * 100}ms` }}
                />
              ))}
            </svg>
            <div className="admin-donut-center">
              <strong className="admin-donut-total admin-num">
                <AnimatedNumber value={totalDocs} locale />
              </strong>
              <span className="admin-donut-sub">tài liệu</span>
            </div>
          </div>

          <div className="admin-donut-legend">
            {segments.map((seg) => (
              <div key={seg.label}>
                <div className="admin-donut-row">
                  <span className="admin-donut-name">
                    <span
                      className="admin-donut-swatch"
                      style={{ backgroundColor: seg.color }}
                      aria-hidden="true"
                    />
                    {seg.label}
                  </span>
                  <span className="admin-subtext admin-num">
                    {seg.count.toLocaleString("vi-VN")} ({Math.round(seg.percent)}%)
                  </span>
                </div>
                <div className="admin-bar-track">
                  <div
                    className="admin-bar-fill"
                    style={{
                      width: `${inView ? seg.percent : 0}%`,
                      backgroundColor: seg.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </article>
    </section>
  );
}
