"use client";

import { Download, Flame, Pin, Sparkles } from "lucide-react";
import type { DocumentItem } from "@/lib/mock/dashboard";

interface LibrarySuggestProps {
  documents: readonly DocumentItem[];
  featuredId: string;
  onViewDocument: (doc: DocumentItem) => void;
}

interface SuggestSlot {
  key: "featured" | "newest" | "popular";
  label: string;
  doc: DocumentItem;
  tone: "crimson" | "blue" | "gold";
}

/**
 * 3 thẻ gợi ý nhanh dưới dải tìm kiếm: Nổi bật, Mới nhất, Tải nhiều.
 * Chỉ lấy từ danh sách tài liệu hiện có; nếu thiếu tài liệu sẽ ẩn thẻ tương ứng.
 */
export default function LibrarySuggest({
  documents,
  featuredId,
  onViewDocument,
}: LibrarySuggestProps) {
  if (documents.length === 0) return null;

  const featuredDoc = documents.find((d) => d.id === featuredId) ?? null;

  const newestDoc = documents.reduce<DocumentItem | null>((best, item) => {
    if (!best) return item;
    return item.uploadedAt.localeCompare(best.uploadedAt) > 0 ? item : best;
  }, null);

  const popularDoc = documents.reduce<DocumentItem | null>((best, item) => {
    if (!best) return item;
    return item.downloads > best.downloads ? item : best;
  }, null);

  const slots: SuggestSlot[] = [];
  if (featuredDoc) {
    slots.push({
      key: "featured",
      label: "Nổi bật",
      doc: featuredDoc,
      tone: "crimson",
    });
  }
  if (newestDoc) {
    slots.push({
      key: "newest",
      label: "Mới nhất",
      doc: newestDoc,
      tone: "blue",
    });
  }
  if (popularDoc) {
    slots.push({
      key: "popular",
      label: "Tải nhiều",
      doc: popularDoc,
      tone: "gold",
    });
  }

  if (slots.length === 0) return null;

  return (
    <section
      className="library-suggest-grid"
      aria-label="Gợi ý tài liệu nhanh"
    >
      {slots.map(({ key, label, doc, tone }) => (
        <button
          key={key}
          type="button"
          className={`library-suggest-card library-suggest-card--${tone}`}
          onClick={() => onViewDocument(doc)}
        >
          <span className={`library-suggest-tag library-suggest-tag--${tone}`}>
            {key === "featured" ? (
              <Pin size={11} strokeWidth={2.6} aria-hidden="true" />
            ) : key === "newest" ? (
              <Sparkles size={11} strokeWidth={2.6} aria-hidden="true" />
            ) : (
              <Flame size={11} strokeWidth={2.6} aria-hidden="true" />
            )}
            {label}
          </span>

          <strong className="library-suggest-title" title={doc.title}>
            {doc.title}
          </strong>

          <div className="library-suggest-meta">
            <span className="library-suggest-code">{doc.courseCode}</span>
            <span className="library-suggest-downloads">
              <Download size={12} strokeWidth={2.5} aria-hidden="true" />
              {doc.downloads.toLocaleString("vi-VN")} lượt tải
            </span>
          </div>
        </button>
      ))}
    </section>
  );
}
