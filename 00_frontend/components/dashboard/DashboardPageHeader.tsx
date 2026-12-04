import Link from "next/link";
import { ArrowLeft, type LucideIcon } from "lucide-react";
import "./page-header-pixel.css";

/**
 * Hero dùng chung cho GPA / Chương trình / Hồ sơ: cao đúng 220px,
 * trái = icon khung + tiêu đề lớn + mô tả một dòng + hành động/số liệu,
 * phải = cảnh pixel thuần CSS (không breadcrumb, không ảnh).
 */

interface DashboardPageHeaderProps {
  icon: LucideIcon;
  title: string;
  titleHighlight?: string;
  description: string;
  scene: "ledger" | "road" | "card";
  actions?: React.ReactNode;
  meta?: React.ReactNode;
  /** Nút quay lại trang cha (trang con không có tab riêng trên thanh điều hướng). */
  back?: { href: string; label: string };
}

export default function DashboardPageHeader({
  icon: Icon,
  title,
  titleHighlight,
  description,
  scene,
  actions,
  meta,
  back,
}: DashboardPageHeaderProps) {
  return (
    <header className="sub-hero">
      {back && (
        <Link href={back.href} className="sub-hero-back">
          <ArrowLeft size={16} aria-hidden="true" />
          {back.label}
        </Link>
      )}
      <div className="sub-hero-copy">
        <div className="sub-hero-titlebar">
          <span className="sub-hero-logo" aria-hidden="true">
            <Icon size={32} strokeWidth={2.2} />
          </span>
          <h1 className="sub-hero-title">
            {title}
            {titleHighlight && <> <span>{titleHighlight}</span></>}
          </h1>
        </div>
        <p className="sub-hero-desc" title={description}>{description}</p>
        {(actions || meta) && (
          <div className="sub-hero-tools">
            {actions}
            {meta && <div className="sub-hero-meta">{meta}</div>}
          </div>
        )}
      </div>
      <div className={`sub-hero-scene sub-hero-scene--${scene}`} aria-hidden="true">
        {scene === "ledger" && (
          <>
            <span className="sh-page">
              <i /><i /><i /><i /><i />
            </span>
            <span className="sh-coin" />
            <span className="sh-coin sh-coin--b" />
          </>
        )}
        {scene === "road" && (
          <>
            <span className="sh-road">
              {[1, 2, 3, 4, 5].map((n) => <span key={n} className={`sh-seg sh-seg--${n}`} />)}
              <span className="sh-node sh-node--done sh-node--1" />
              <span className="sh-node sh-node--done sh-node--2" />
              <span className="sh-node sh-node--now sh-node--3" />
              <span className="sh-node sh-node--todo sh-node--4" />
              <span className="sh-node sh-node--todo sh-node--5" />
              <span className="sh-flag" />
            </span>
          </>
        )}
        {scene === "card" && (
          <span className="sh-id">
            <b className="sh-id-photo" />
            <i /><i /><i />
          </span>
        )}
      </div>
    </header>
  );
}
