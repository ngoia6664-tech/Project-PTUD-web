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
 * Thẻ tài liệu thư viện kiểu Neo-brutalism:
 * Bìa vuông pastel theo subjectTone bên trái (mã môn cỡ lớn Arial Black),
 * chip loại tệp màu, chip Nổi bật nghiêng, mô tả cắt 2 dòng, lượt tải nổi bật,
 * và hàng nút Yêu thích / Tải xuống / Xem chi tiết (nền đen chữ vàng).
 */

interface LibraryCardProps {
  doc: DocumentItem;
  featured?: boolean;
  onToggleFavorite: (id: string) => void;
}

const TYPE_META: Record<
  DocumentItem["fileType"],
  { label: string; className: string }
> = {
  PDF: { label: "PDF", className: "library-type-chip--pdf" },
  SLIDE: { label: "SLIDE", className: "library-type-chip--slide" },
  "DE-THI": { label: "Đề thi", className: "library-type-chip--exam" },
  DOC: { label: "DOC", className: "library-type-chip--doc" },
};

export default function LibraryCard({
  doc,
  featured = false,
  onToggleFavorite,
}: LibraryCardProps) {
  const subjectTone =
    Array.from(doc.courseCode || doc.courseName).reduce(
      (hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0,
      0,
    ) % 5;

  const typeInfo = TYPE_META[doc.fileType];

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
          <span className="library-subject-code">{doc.courseCode}</span>
          <span className="library-subject-name">{doc.courseName}</span>
        </div>

        <div className="library-doc-body">
          <div className="library-doc-top">
            <div className="library-doc-chips">
              {featured && (
                <span className="library-featured-tag">
                  <Pin size={11} strokeWidth={2.6} aria-hidden="true" />
                  Nổi bật
                </span>
              )}
              <span className={`library-type-chip ${typeInfo.className}`}>
                <FileText size={11} strokeWidth={2.6} aria-hidden="true" />
                {typeInfo.label}
              </span>
            </div>

            <span className="library-doc-downloads" title="Số lượt tải xuống">
              <Download size={13} strokeWidth={2.6} aria-hidden="true" />
              <strong>{doc.downloads.toLocaleString("vi-VN")}</strong>
            </span>
          </div>

          <h3 className="library-doc-title">{doc.title}</h3>

          <p className="library-doc-description">{doc.description}</p>

          <div className="library-doc-meta">
            <span>
              <BookOpen size={12} strokeWidth={2.4} aria-hidden="true" />
              {doc.courseName}
            </span>
            <span className="library-doc-number">
              <HardDrive size={12} strokeWidth={2.4} aria-hidden="true" />
              {doc.fileSize}
            </span>
            <span>
              <User size={12} strokeWidth={2.4} aria-hidden="true" />
              {doc.uploadedBy}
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
            <Heart
              size={14}
              strokeWidth={2.4}
              fill={doc.isFavorite ? "currentColor" : "none"}
              aria-hidden="true"
            />
            <span>{doc.isFavorite ? "Đã thích" : "Yêu thích"}</span>
          </button>

          <button
            type="button"
            className="dash-ghost-action library-card-download"
            onClick={() =>
              window.alert(
                `Mô phỏng tải xuống: ${doc.title} (${doc.fileSize})`,
              )
            }
          >
            <Download size={14} strokeWidth={2.4} aria-hidden="true" />
            <span>Tải xuống</span>
          </button>
        </div>

        <button
          type="button"
          className="library-card-view"
          onClick={() =>
            window.alert(
              `Chi tiết tài liệu mẫu: ${doc.title}\nMôn: ${doc.courseName}`,
            )
          }
        >
          <span>Xem chi tiết</span>
          <ArrowRight size={14} strokeWidth={2.6} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}
