"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GraduationCap } from "lucide-react";

/**
 * Thanh 3 tab con dùng chung cho nhóm Học tập (/dashboard/study, /dashboard/gpa,
 * /dashboard/curriculum). Là liên kết chuyển trang thật xác định trạng thái chọn
 * theo usePathname(), giữ mục "Học tập" ở sidebar luôn sáng qua extraPrefixes.
 */

interface StudyTabItem {
  href: string;
  label: string;
  exact?: boolean;
}

const STUDY_TABS: StudyTabItem[] = [
  { href: "/dashboard/study", label: "Tổng quan", exact: true },
  { href: "/dashboard/gpa", label: "Bảng điểm & GPA" },
  { href: "/dashboard/curriculum", label: "Chương trình" },
];

export function StudyTabs() {
  const pathname = usePathname() ?? "";

  return (
    <nav className="study-tabs" aria-label="Các mục trong Học tập">
      {STUDY_TABS.map((tab) => {
        const isActive = tab.exact
          ? pathname === tab.href
          : pathname === tab.href || pathname.startsWith(`${tab.href}/`);

        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            className={`study-tab ${isActive ? "is-active" : ""}`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

interface StudyPageHeaderProps {
  /** Dùng "h1" ở trang trung tâm Học tập; dùng "p" ở GPA/Chương trình để không trùng h1 của trang con. */
  as?: "h1" | "p";
  subtitle?: string;
}

export function StudyPageHeader({
  as = "h1",
  subtitle,
}: StudyPageHeaderProps) {
  const HeadingTag = as;

  return (
    <div className="study-page-head">
      <div className="study-page-title-wrap">
        <HeadingTag
          id={as === "h1" ? "study-hero-title" : undefined}
          className="dash-title-plate"
        >
          <span className="dash-title-plate-ico" aria-hidden="true">
            <GraduationCap size={20} strokeWidth={2.4} />
          </span>
          <span className="dash-title-plate-text">Học tập</span>
        </HeadingTag>
        {subtitle && <p className="study-page-sub">{subtitle}</p>}
      </div>
      <StudyTabs />
    </div>
  );
}

export default StudyTabs;
