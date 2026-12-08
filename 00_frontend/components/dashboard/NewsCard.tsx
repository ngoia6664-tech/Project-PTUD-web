"use client";

import { ArrowRight, Bookmark, CheckCircle2, ExternalLink, Pin } from "lucide-react";
import { NEWS_CATEGORY_LABELS, type NewsPost } from "@/lib/mock/dashboard";

interface NewsCardProps {
  post: NewsPost;
  onToggleRead: (id: string) => void;
  onToggleSaved: (id: string) => void;
  onViewDetail?: (post: NewsPost) => void;
  isSelected?: boolean;
}

/** Chấm đỏ nhỏ đánh dấu tin chưa đọc theo phong cách hồ sơ Neo-brutalism (bỏ dấu sáp/tem giấy). */
export function NewsReadMark({
  isRead,
}: {
  postId: string;
  isRead: boolean | undefined;
}) {
  if (isRead !== false) return null;
  return (
    <span
      className="news-unread-dot"
      role="img"
      aria-label="Chưa đọc"
      title="Chưa đọc"
    />
  );
}

export default function NewsCard({
  post,
  onToggleRead,
  onToggleSaved,
  onViewDetail,
  isSelected = false,
}: NewsCardProps) {
  const dateText = new Date(post.publishedAt).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  return (
    <article
      className={`news-card ${post.isRead ? "is-read" : ""} ${isSelected ? "is-selected" : ""}`}
      data-category={post.category}
    >
      <div className="news-card-top">
        <div className="news-card-badges">
          <NewsReadMark postId={post.id} isRead={post.isRead} />
          <span
            className="news-chip news-chip--category"
            data-category={post.category}
          >
            {NEWS_CATEGORY_LABELS[post.category]}
          </span>
          {post.isNew && <span className="news-chip news-chip--new">Mới</span>}
          {post.isPinned && (
            <span className="news-chip news-chip--pinned">
              <Pin size={11} strokeWidth={2.6} aria-hidden="true" />
              Ghim
            </span>
          )}
        </div>

        <time className="news-card-date" dateTime={post.publishedAt}>
          {dateText}
        </time>
      </div>

      <h3 className="news-card-title">
        {onViewDetail ? (
          <button
            type="button"
            className="dash-news-title-btn news-title-btn"
            onClick={() => onViewDetail(post)}
          >
            {post.title}
          </button>
        ) : (
          post.title
        )}
      </h3>

      <p className="news-card-summary">{post.summary}</p>

      <div className="news-card-meta">
        <span className="news-card-source">{post.sourceName}</span>
        {/* Chừa vị trí trống cho thông tin hạn chót ở đợt sau */}
      </div>

      <div className="news-card-footer">
        <div className="news-card-actions">
          <button
            type="button"
            aria-pressed={post.isSaved}
            className={`news-action-btn ${post.isSaved ? "is-active" : ""}`}
            onClick={() => onToggleSaved(post.id)}
          >
            <Bookmark size={14} fill={post.isSaved ? "currentColor" : "none"} />
            <span>{post.isSaved ? "Đã lưu" : "Lưu"}</span>
          </button>
          <button
            type="button"
            aria-pressed={post.isRead}
            className={`news-action-btn ${post.isRead ? "is-active" : ""}`}
            onClick={() => onToggleRead(post.id)}
          >
            <CheckCircle2 size={14} />
            <span>{post.isRead ? "Đã đọc" : "Đánh dấu đọc"}</span>
          </button>
        </div>

        {onViewDetail ? (
          <button
            type="button"
            className="news-detail-btn"
            onClick={() => onViewDetail(post)}
          >
            Xem chi tiết
            <ArrowRight size={13} strokeWidth={2.6} aria-hidden="true" />
          </button>
        ) : (
          <a
            href={post.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="news-detail-btn"
          >
            Xem bài gốc
            <ExternalLink size={13} strokeWidth={2.6} aria-hidden="true" />
          </a>
        )}
      </div>
    </article>
  );
}
