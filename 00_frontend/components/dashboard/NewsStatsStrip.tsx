"use client";

import { Bookmark, CalendarRange, EyeOff, Newspaper } from "lucide-react";
import StatsStrip, { type StatsStripItem } from "./StatsStrip";

interface NewsStatsStripProps {
  total: number;
  unread: number;
  saved: number;
  /** Ngày đăng của tin mới nhất, dạng dd/mm; null khi chưa có tin */
  newestDate: string | null;
  loading: boolean;
  error: boolean;
  onlyUnread: boolean;
  onlySaved: boolean;
  onShowAll: () => void;
  onToggleUnread: () => void;
  onToggleSaved: () => void;
}

export default function NewsStatsStrip({
  total,
  unread,
  saved,
  newestDate,
  loading,
  error,
  onlyUnread,
  onlySaved,
  onShowAll,
  onToggleUnread,
  onToggleSaved,
}: NewsStatsStripProps) {
  const formatVal = (val: number | string | null) =>
    error || val === null ? "—" : val;

  const items: StatsStripItem[] = [
    {
      id: "total",
      label: "Tổng",
      tag: "TOÀN BỘ",
      value: formatVal(total),
      icon: <Newspaper size={14} strokeWidth={2.5} aria-hidden="true" />,
      tone: "c1",
      onClick: onShowAll,
      active: !onlyUnread && !onlySaved,
    },
    {
      id: "unread",
      label: "Chưa đọc",
      tag: "CẦN XEM",
      value: formatVal(unread),
      icon: <EyeOff size={14} strokeWidth={2.5} aria-hidden="true" />,
      tone: "c2",
      tagAlt: true,
      onClick: onToggleUnread,
      active: onlyUnread,
    },
    {
      id: "saved",
      label: "Đã lưu",
      tag: "HỒ SƠ",
      value: formatVal(saved),
      icon: <Bookmark size={14} strokeWidth={2.5} aria-hidden="true" />,
      tone: "c3",
      onClick: onToggleSaved,
      active: onlySaved,
    },
    {
      // Tin được đồng bộ theo đợt nên "tuần này" hay ra 0; hiện ngày đăng tin mới nhất thì luôn có nghĩa
      id: "newest",
      label: "Tin mới nhất",
      tag: "NGÀY ĐĂNG",
      value: formatVal(newestDate),
      icon: <CalendarRange size={14} strokeWidth={2.5} aria-hidden="true" />,
      tone: "c4",
      tagAlt: true,
      onClick: onShowAll,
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
