"use client";

import {
  ArrowRight,
  BookOpen,
  Download,
  FileText,
  HardDrive,
  Heart,
  Pin,
  User,
} from "lucide-react";
import type { DocumentItem } from "@/lib/mock/dashboard";

/**
 * Thẻ tài liệu thư viện:
 * Nhãn môn học bên trái giữ màu ổn định theo mã môn,
 * thông tin môn học, tác giả, dung lượng, lượt tải và nút Yêu thích / Tải xuống / Xem chi tiết.
 */

interface LibraryCardProps {
  doc: DocumentItem;
  featured?: boolean;
  onToggleFavorite: (id: string) => void;
}

const TYPE_BADGE: Record<DocumentItem["fileType"], string> = {
  PDF: "dash-badge--crimson",
  SLIDE: "dash-badge--gold",
  "DE-THI": "dash-badge--crimson-soft",
  DOC: "dash-badge--blue",
};

export default function LibraryCard({
  doc,
  featured = false,
  onToggleFavorite,
}: LibraryCardProps) {
  const subjectTone = Array.from(doc.courseCode || doc.courseName).reduce(
    (hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0,
    0,
  ) % 5;

  return (
    <article
      className={`dash-card dash-card--hover dash-doc-card${featured ? " library-doc-featured" : ""}`}
      data-subject-tone={subjectTone}
    >
      <div className="dash-doc-main">
        <div
          className={`dash-doc-cover dash-doc-cover--${doc.coverAccent}`}
          aria-hidden="true"
        >
          <span className="library-subject-name">{doc.courseName}</span>
          <span className="library-subject-code">
            {doc.courseCode}
          </span>
        </div>

        <div className="library-doc-body">
          <div className="library-doc-chips">
            {featured && <span className="dash-badge library-featured-tag"><Pin size={11} aria-hidden="true" />Nổi bật</span>}
            <span className={`dash-badge ${TYPE_BADGE[doc.fileType]}`}>
              <FileText size={11} />
              {doc.fileType}
            </span>
          </div>

          <h3 className="library-doc-title">
            {doc.title}
          </h3>

          <p className="library-doc-description">
            {doc.description}
          </p>

          <div className="library-doc-meta">
            <span>
              <BookOpen size={12} />
              {doc.courseName}
            </span>
            <span className="library-doc-number">
              <HardDrive size={12} />
              {doc.fileSize}
            </span>
            <span>
              <User size={12} />
              {doc.uploadedBy}
            </span>
            <span className="library-doc-number">
              <Download size={12} />
              {doc.downloads.toLocaleString("vi-VN")} lượt tải
            </span>
          </div>
        </div>
      </div>

      <div className="dash-doc-actions">
        <div className="library-doc-utilities">
          <button
            type="button"
            className={`dash-ghost-action library-card-favorite ${
              doc.isFavorite ? "dash-ghost-action--active" : ""
            }`}
            onClick={() => onToggleFavorite(doc.id)}
            aria-pressed={doc.isFavorite}
          >
            <Heart size={14} fill={doc.isFavorite ? "currentColor" : "none"} />
            {doc.isFavorite ? "Đã yêu thích" : "Yêu thích"}
          </button>

          <button
            type="button"
            className="dash-ghost-action"
            onClick={() =>
              window.alert(`Mô phỏng tải xuống: ${doc.title} (${doc.fileSize})`)
            }
          >
            <Download size={14} />
            Tải xuống
          </button>
        </div>

        <button
          type="button"
          className="dash-btn dash-btn--outline-crimson dash-btn--sm"
          onClick={() =>
            window.alert(`Chi tiết tài liệu mẫu: ${doc.title}\nMôn: ${doc.courseName}`)
          }
        >
          Xem chi tiết
          <ArrowRight size={13} />
        </button>
      </div>
    </article>
  );
}
