"use client";

import Link from "next/link";
import { ArrowRight, BellRing, EyeOff, Lock, Users } from "lucide-react";
import AnimatedNumber from "@/components/ui/AnimatedNumber";

/**
 * 4 thẻ thống kê trang /admin. Số do trang tính từ các danh sách mẫu;
 * mỗi thẻ là liên kết mở đúng trang/bộ lọc tương ứng.
 */

export interface AdminOverviewNumbers {
  totalUsers: number;
  newUsersThisMonth: number;
  lockedUsers: number;
  hiddenNews: number;
  totalNews: number;
  notices: number;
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
      icon: EyeOff,
      label: "Tin đang ẩn",
      value: stats.hiddenNews,
      foot: `trên ${stats.totalNews} bài viết`,
      href: "/admin/news?status=hidden",
    },
    {
      tone: "c4",
      icon: BellRing,
      label: "Thông báo lớp",
      value: stats.notices,
      foot: "Nghỉ học, dạy bù, đổi phòng",
      href: "/admin/schedule",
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
