"use client";

import Link from "next/link";
import { ArrowRight, FileCheck2, Lock, UserCheck, Users } from "lucide-react";
import AnimatedNumber from "@/components/ui/AnimatedNumber";

/**
 * 4 thẻ thống kê trang /admin tính từ dữ liệu API thật (/api/admin/users và /api/admin/documents);
 * mỗi thẻ là liên kết mở đúng trang/bộ lọc tương ứng.
 */

export interface AdminOverviewNumbers {
  totalUsers: number;
  newUsersThisMonth: number;
  lockedUsers: number;
  pendingUsers: number;
  approvedDocs: number;
  totalDocs: number;
}

export default function AdminOverviewStats({ stats }: { stats: AdminOverviewNumbers }) {
  const cards = [
    {
      tone: "c1",
      icon: Users,
      label: "Tài khoản",
      value: stats.totalUsers,
      foot: `+${stats.newUsersThisMonth} trong tháng này`,
      href: "/admin/users",
    },
    {
      tone: "c2",
      icon: Lock,
      label: "Đang bị khóa",
      value: stats.lockedUsers,
      foot: "Mở danh sách tài khoản khóa",
      href: "/admin/users?status=locked",
    },
    {
      tone: "c3",
      icon: UserCheck,
      label: "Tài khoản chờ duyệt",
      value: stats.pendingUsers,
      foot: "Mở danh sách chờ duyệt",
      href: "/admin/users?status=pending",
    },
    {
      tone: "c4",
      icon: FileCheck2,
      label: "Tài liệu đã duyệt",
      value: stats.approvedDocs,
      foot: `trên ${stats.totalDocs} tài liệu`,
      href: "/admin/library?status=approved",
    },
  ];

  return (
    <section className="admin-stats-grid" aria-label="Số liệu tổng quan">
      {cards.map(({ tone, icon: Icon, label, value, foot, href }) => (
        <Link key={href} href={href} className={`admin-stat-card admin-stat-card--${tone}`}>
          <span className="admin-stat-head">
            <Icon size={15} strokeWidth={2.5} aria-hidden="true" />
            {label}
          </span>
          <span className="admin-stat-value">
            <AnimatedNumber value={value} locale />
          </span>
          <span className="admin-stat-foot">
            <span className="admin-stat-label">{foot}</span>
            <ArrowRight size={16} aria-hidden="true" />
          </span>
        </Link>
      ))}
    </section>
  );
}
