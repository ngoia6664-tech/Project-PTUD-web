"use client";

import { FileText, Newspaper, UserPlus, Users } from "lucide-react";
import AnimatedNumber from "@/components/ui/AnimatedNumber";
import type { AdminOverviewStats as AdminOverviewStatsData } from "@/lib/mock/admin";

/**
 * 4 thẻ KPI tổng quan trang /admin theo phong cách Neo-brutalism nâng cấp:
 * Nền màu tương phản cao (--admin-c1..c4), nhãn sticker góc trên phải,
 * số liệu lớn đếm từ 0 và cột sparkline mini.
 */

interface AdminOverviewStatsProps {
  stats: AdminOverviewStatsData;
}

const SPARKLINES = [
  [40, 55, 50, 70, 85, 100],
  [35, 50, 62, 72, 84, 100],
  [60, 80, 100, 70, 90, 45],
  [30, 48, 95, 60, 45, 72],
];

export default function AdminOverviewStats({ stats }: AdminOverviewStatsProps) {
  return (
    <section
      className="admin-stats-grid"
      aria-label="Chỉ số quản trị tổng quan"
    >
      <article className="admin-card admin-stat-card admin-stat-card--c1">
        <span className="admin-stat-sticker">+{stats.usersGrowthPercent}%</span>
        <span className="admin-stat-head">
          <Users size={15} strokeWidth={2.5} aria-hidden="true" />
          Tổng người dùng
        </span>
        <div className="admin-stat-value">
          <AnimatedNumber value={stats.totalUsers} locale />
        </div>
        <div className="admin-stat-foot">
          <span className="admin-stat-label">
            Tổng người dùng (+{stats.usersGrowthPercent}%)
          </span>
          <span className="admin-stat-spark" aria-hidden="true">
            {SPARKLINES[0].map((h, i) => (
              <i
                key={i}
                className="admin-stat-spark-bar"
                style={{ height: `${h}%` }}
              />
            ))}
          </span>
        </div>
      </article>

      <article className="admin-card admin-stat-card admin-stat-card--c2">
        <span className="admin-stat-sticker admin-stat-sticker--alt">
          THÁNG NÀY
        </span>
        <span className="admin-stat-head">
          <UserPlus size={15} strokeWidth={2.5} aria-hidden="true" />
          Người dùng mới
        </span>
        <div className="admin-stat-value">
          <AnimatedNumber value={stats.newUsersThisMonth} prefix="+" locale />
        </div>
        <div className="admin-stat-foot">
          <span className="admin-stat-label">Người dùng mới tháng này</span>
          <span className="admin-stat-spark" aria-hidden="true">
            {SPARKLINES[1].map((h, i) => (
              <i
                key={i}
                className="admin-stat-spark-bar"
                style={{ height: `${h}%` }}
              />
            ))}
          </span>
        </div>
      </article>

      <article className="admin-card admin-stat-card admin-stat-card--c3">
        <span className="admin-stat-sticker">ĐỒNG BỘ</span>
        <span className="admin-stat-head">
          <Newspaper size={15} strokeWidth={2.5} aria-hidden="true" />
          Tin tức kéo về
        </span>
        <div className="admin-stat-value">
          <AnimatedNumber value={stats.fetchedNewsCount} locale />
        </div>
        <div className="admin-stat-foot">
          <span className="admin-stat-label">Tin mới kéo về gần đây</span>
          <span className="admin-stat-spark" aria-hidden="true">
            {SPARKLINES[2].map((h, i) => (
              <i
                key={i}
                className="admin-stat-spark-bar"
                style={{ height: `${h}%` }}
              />
            ))}
          </span>
        </div>
      </article>

      <article className="admin-card admin-stat-card admin-stat-card--c4">
        <span className="admin-stat-sticker admin-stat-sticker--alt">
          {stats.pendingDocumentsCount} CHỜ DUYỆT
        </span>
        <span className="admin-stat-head">
          <FileText size={15} strokeWidth={2.5} aria-hidden="true" />
          Kho tài liệu
        </span>
        <div className="admin-stat-value">
          <AnimatedNumber value={stats.totalDocuments} locale />
        </div>
        <div className="admin-stat-foot">
          <span className="admin-stat-label">
            Tài liệu ({stats.pendingDocumentsCount} chờ duyệt)
          </span>
          <span className="admin-stat-spark" aria-hidden="true">
            {SPARKLINES[3].map((h, i) => (
              <i
                key={i}
                className="admin-stat-spark-bar"
                style={{ height: `${h}%` }}
              />
            ))}
          </span>
        </div>
      </article>
    </section>
  );
}
