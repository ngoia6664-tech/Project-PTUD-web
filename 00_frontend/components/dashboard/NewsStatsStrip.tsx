"use client";

import { Bookmark, CalendarRange, EyeOff, Newspaper } from "lucide-react";
import StatsStrip, { type StatsStripItem } from "./StatsStrip";

interface NewsStatsStripProps {
  total: number;
  unread: number;
  saved: number;
  thisWeek: number | null;
  loading: boolean;
  error: boolean;
}

export default function NewsStatsStrip({
  total,
  unread,
  saved,
  thisWeek,
  loading,
  error,
}: NewsStatsStripProps) {
  const formatVal = (val: number | null) =>
    error || val === null ? "—" : val;

  const items: StatsStripItem[] = [
    {
      id: "total",
      label: "Tổng",
      tag: "TOÀN BỘ",
      value: formatVal(total),
      icon: <Newspaper size={14} strokeWidth={2.5} aria-hidden="true" />,
      tone: "c1",
    },
    {
      id: "unread",
      label: "Chưa đọc",
      tag: "CẦN XEM",
      value: formatVal(unread),
      icon: <EyeOff size={14} strokeWidth={2.5} aria-hidden="true" />,
      tone: "c2",
      tagAlt: true,
    },
    {
      id: "saved",
      label: "Đã lưu",
      tag: "HỒ SƠ",
      value: formatVal(saved),
      icon: <Bookmark size={14} strokeWidth={2.5} aria-hidden="true" />,
      tone: "c3",
    },
    {
      id: "week",
      label: "Tuần này",
      tag: "7 NGÀY",
      value: formatVal(thisWeek),
      icon: <CalendarRange size={14} strokeWidth={2.5} aria-hidden="true" />,
      tone: "c4",
      tagAlt: true,
    },
  ];

  return (
    <StatsStrip
      items={items}
      ariaLabel="Thống kê tin tức"
      loading={loading}
      compact
    />
  );
}
