"use client";

import { useEffect, useRef } from "react";
import { ArrowRight, Bookmark, CheckCircle2, ExternalLink, Pin } from "lucide-react";
import { NEWS_CATEGORY_LABELS, type NewsPost } from "@/lib/mock/dashboard";

interface NewsCardProps {
  post: NewsPost;
  onToggleRead: (id: string) => void;
  onToggleSaved: (id: string) => void;
  onViewDetail?: (post: NewsPost) => void;
}

// A shared paper mark: animate a state change, never an already-read first render.
export function NewsReadMark({ postId, isRead }: { postId: string; isRead: boolean | undefined }) {
  const previous = useRef({ postId, isRead });
  const stampRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const becameRead = previous.current.postId === postId && previous.current.isRead === false && isRead === true;
    stampRef.current?.classList.toggle("news-read-stamp--play", becameRead);
    previous.current = { postId, isRead };
  }, [postId, isRead]);

  return (
    <>
      {isRead === false && <span className="news-pixel-unread news-wax-seal" role="img" aria-label="Chưa đọc" />}
      <span
        ref={stampRef}
        className="news-read-stamp"
        aria-hidden="true"
        onAnimationEnd={(event) => event.currentTarget.classList.remove("news-read-stamp--play")}
      >
        ĐÃ ĐỌC
      </span>
    </>
  );
}

export default function NewsCard({ post, onToggleRead, onToggleSaved, onViewDetail }: NewsCardProps) {
  const dateText = new Date(post.publishedAt).toLocaleDateString("vi-VN");

  return (
    <article
      className={`dash-card dash-card--hover dash-news-card ${post.isRead ? "dash-news-card--read" : ""}`}
      data-category={post.category}
    >
      <NewsReadMark postId={post.id} isRead={post.isRead} />
      <div className="dash-news-card-body">
        <div className="news-pixel-copy">
          <div className="news-pixel-badges">
            <span className="dash-badge dash-badge--gold news-pixel-category" data-category={post.category}>
              {NEWS_CATEGORY_LABELS[post.category]}
            </span>
            {post.isNew && <span className="dash-badge dash-badge--crimson news-pixel-new">Mới</span>}
            {post.isPinned && (
              <span className="dash-badge dash-badge--gold news-pixel-pinned"><Pin size={12} />Ghim</span>
            )}
          </div>
          <h3 className="news-pixel-title">
            {onViewDetail ? (
              <button type="button" className="dash-news-title-btn" onClick={() => onViewDetail(post)}>
                {post.title}
              </button>
            ) : post.title}
          </h3>
          <p className="news-pixel-summary">{post.summary}</p>
          <div className="news-pixel-meta">
            <span>{post.sourceName}</span>
            <time className="news-pixel-date" dateTime={post.publishedAt}>{dateText}</time>
          </div>
        </div>
      </div>
      <div className="dash-news-card-footer">
        <div className="news-note-actions">
          <button
            type="button"
            aria-pressed={post.isSaved}
            className={`dash-ghost-action ${post.isSaved ? "dash-ghost-action--active" : ""}`}
            onClick={() => onToggleSaved(post.id)}
          >
            <Bookmark size={14} fill={post.isSaved ? "currentColor" : "none"} />
            {post.isSaved ? "Đã lưu" : "Lưu"}
          </button>
          <button
            type="button"
            aria-pressed={post.isRead}
            className={`dash-ghost-action ${post.isRead ? "dash-ghost-action--active" : ""}`}
            onClick={() => onToggleRead(post.id)}
          >
            <CheckCircle2 size={14} />
            {post.isRead ? "Đã đọc" : "Đánh dấu đọc"}
          </button>
        </div>
        {onViewDetail ? (
          <button type="button" className="dash-btn dash-btn--outline-crimson dash-btn--sm" onClick={() => onViewDetail(post)}>
            Xem chi tiết<ArrowRight size={13} />
          </button>
        ) : (
          <a href={post.sourceUrl} target="_blank" rel="noopener noreferrer" className="dash-btn dash-btn--outline-crimson dash-btn--sm">
            Xem bài gốc<ExternalLink size={13} />
          </a>
        )}
      </div>
    </article>
  );
}
