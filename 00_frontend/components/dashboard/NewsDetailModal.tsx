"use client";

import { useEffect, useState } from "react";
import { Calendar, CheckCircle2, Shield, X } from "lucide-react";
import { NewsReadMark } from "./NewsCard";
import { ErrorState } from "@/components/ui/DataStates";
import { NEWS_CATEGORY_LABELS, type NewsPost } from "@/lib/mock/dashboard";
import { fetchNewsDetail, type NewsDetail } from "@/lib/newsApi";

interface NewsDetailModalProps {
  postId: string | null;
  preview?: NewsPost | null;
  onClose: () => void;
  isRead?: boolean;
  onToggleRead?: (id: string) => void;
}

interface DetailFetchResult {
  requestKey: string;
  detail: NewsDetail | null;
  error: string | null;
}

export default function NewsDetailModal({
  postId,
  preview = null,
  onClose,
  isRead,
  onToggleRead,
}: NewsDetailModalProps) {
  const [reloadTick, setReloadTick] = useState(0);
  const [result, setResult] = useState<DetailFetchResult | null>(null);

  const requestKey = postId ? `${postId}:${reloadTick}` : null;

  useEffect(() => {
    if (!postId || !requestKey) return;

    let cancelled = false;
    const activeId = postId;
    const activeKey = requestKey;

    async function loadDetail() {
      try {
        const data = await fetchNewsDetail(activeId);
        if (cancelled) return;
        setResult({ requestKey: activeKey, detail: data, error: null });
      } catch (err: unknown) {
        if (cancelled) return;
        const message =
          err instanceof Error && err.message
            ? err.message
            : "Không thể tải nội dung chi tiết bài viết. Vui lòng thử lại.";
        setResult({ requestKey: activeKey, detail: null, error: message });
      }
    }

    loadDetail();
    return () => {
      cancelled = true;
    };
  }, [postId, requestKey]);

  useEffect(() => {
    if (!postId) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [postId, onClose]);

  if (!postId || !requestKey) return null;

  const isCurrentResult = result?.requestKey === requestKey;
  const loading = !isCurrentResult;
  const detail = isCurrentResult ? result.detail : null;
  const error = isCurrentResult ? result.error : null;

  const activeCategory = detail?.category ?? preview?.category;
  const isNew = detail?.isNew ?? preview?.isNew ?? false;
  const displayDate = detail?.publishedAt ?? preview?.publishedAt;
  const dateText = displayDate
    ? new Date(displayDate).toLocaleDateString("vi-VN")
    : "";

  const paragraphs = (detail?.content ?? "")
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div
      className="dash-news-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="news-detail-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dash-news-modal news-letter">
        <div className="dash-news-modal-head">
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            {activeCategory && (
              <span className="dash-badge dash-badge--gold news-pixel-category" data-category={activeCategory}>
                {NEWS_CATEGORY_LABELS[activeCategory]}
              </span>
            )}
            {isNew && (
              <span className="dash-badge dash-badge--crimson news-pixel-new">Mới</span>
            )}
          </div>

          <div className="news-letter-marks">
            <NewsReadMark postId={postId} isRead={isRead} />
          </div>

          <button
            type="button"
            className="dash-icon-circle"
            onClick={onClose}
            aria-label="Đóng chi tiết bài viết"
          >
            <X size={17} />
          </button>
        </div>

        <div className="dash-news-modal-body">
          {loading ? (
            <div
              style={{ display: "flex", flexDirection: "column", gap: 14 }}
              aria-busy="true"
              aria-label="Đang tải nội dung bài viết"
            >
              <div
                className="kma-skeleton-line kma-skeleton-line--title"
                style={{ height: 24, width: "78%" }}
              />
              <div
                className="kma-skeleton-line kma-skeleton-line--short"
                style={{ width: "34%" }}
              />
              <div className="kma-skeleton-block" style={{ height: 64 }} />
              <div className="kma-skeleton-line" />
              <div className="kma-skeleton-line" style={{ width: "92%" }} />
              <div className="kma-skeleton-line" style={{ width: "74%" }} />
            </div>
          ) : error ? (
            <ErrorState
              title="Không thể tải chi tiết bài viết"
              message={error}
              onRetry={() => setReloadTick((n) => n + 1)}
            />
          ) : detail ? (
            <>
              <h2 id="news-detail-modal-title" className="dash-news-modal-title">
                {detail.title}
              </h2>

              <div className="dash-news-modal-meta">
                <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                  <Shield size={14} />
                  {detail.sourceName}
                </span>
                {dateText && (
                  <>
                    <span>•</span>
                    <time className="news-pixel-date" dateTime={displayDate}>
                      <Calendar size={14} />
                      {dateText}
                    </time>
                  </>
                )}
              </div>

              {detail.imageUrl && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={detail.imageUrl}
                  alt={detail.title}
                  className="dash-news-modal-cover"
                />
              )}

              {detail.summary.trim() !== "" && (
                <div className="dash-news-modal-section">
                  <span className="dash-news-modal-label">Tóm tắt</span>
                  <p className="dash-news-modal-summary">{detail.summary}</p>
                </div>
              )}

              <div className="dash-news-modal-section">
                <span className="dash-news-modal-label">Nội dung</span>
                <div className="dash-news-modal-content">
                  {paragraphs.length > 0 ? (
                    paragraphs.map((text, idx) => (
                      <p key={idx} style={{ margin: 0 }}>
                        {text}
                      </p>
                    ))
                  ) : (
                    <p className="news-pixel-panel-note">
                      Bài viết chưa có nội dung chi tiết.
                    </p>
                  )}
                </div>
              </div>
            </>
          ) : null}
        </div>

        <div className="dash-news-modal-foot">
          {onToggleRead && isRead !== undefined && (
            <button
              type="button"
              className={`dash-ghost-action ${isRead ? "dash-ghost-action--active" : ""}`}
              aria-pressed={isRead}
              onClick={() => onToggleRead(postId)}
            >
              <CheckCircle2 size={15} />
              {isRead ? "Đã đọc" : "Đánh dấu đọc"}
            </button>
          )}
          <button
            type="button"
            className="dash-btn dash-btn--primary dash-btn--sm"
            onClick={onClose}
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
