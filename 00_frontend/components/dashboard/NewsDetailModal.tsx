"use client";

import { useEffect, useState } from "react";
import {
  Bookmark,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Paperclip,
  Shield,
  X,
} from "lucide-react";
import { NewsReadMark } from "./NewsCard";
import { ErrorState } from "@/components/ui/DataStates";
import { NEWS_CATEGORY_LABELS, type NewsPost } from "@/lib/mock/dashboard";
import { fetchNewsDetail, type NewsDetail } from "@/lib/newsApi";

export interface NewsDetailCommonProps {
  postId: string | null;
  preview?: NewsPost | null;
  onClose: () => void;
  isRead?: boolean;
  onToggleRead?: (id: string) => void;
  isSaved?: boolean;
  onToggleSaved?: (id: string) => void;
}

interface DetailFetchResult {
  requestKey: string;
  detail: NewsDetail | null;
  error: string | null;
}

type DetailTab = "summary" | "content";

/** Phần thân chi tiết dùng chung giữa Khung bên phải (>=1280px) và Modal (<1280px). */
export function NewsDetailContent({
  postId,
  preview = null,
  onClose,
  isRead,
  onToggleRead,
  isSaved,
  onToggleSaved,
  headingId = "news-detail-modal-title",
  headerExtra,
}: NewsDetailCommonProps & {
  headingId?: string;
  headerExtra?: React.ReactNode;
}) {
  const [reloadTick, setReloadTick] = useState(0);
  const [result, setResult] = useState<DetailFetchResult | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTab>("content");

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

  const summaryText = detail?.summary?.trim() || preview?.summary?.trim() || "";

  return (
    <div className="news-detail-shell">
      <div className="news-detail-head">
        <div className="news-detail-badges">
          <NewsReadMark postId={postId} isRead={isRead} />
          {activeCategory && (
            <span
              className="news-chip news-chip--category"
              data-category={activeCategory}
            >
              {NEWS_CATEGORY_LABELS[activeCategory]}
            </span>
          )}
          {isNew && <span className="news-chip news-chip--new">Mới</span>}
        </div>

        <div className="news-detail-head-right">
          {headerExtra}
          <button
            type="button"
            className="news-close-btn"
            onClick={onClose}
            aria-label="Đóng chi tiết bài viết"
          >
            <X size={17} strokeWidth={2.6} />
          </button>
        </div>
      </div>

      <div className="news-detail-body">
        {loading ? (
          <div
            className="news-detail-skeleton"
            aria-busy="true"
            aria-label="Đang tải nội dung bài viết"
          >
            <div className="kma-skeleton-line kma-skeleton-line--title" />
            <div className="kma-skeleton-line kma-skeleton-line--short" />
            <div className="kma-skeleton-block" />
            <div className="kma-skeleton-line" />
            <div className="kma-skeleton-line" style={{ width: "86%" }} />
          </div>
        ) : error ? (
          <ErrorState
            title="Không thể tải chi tiết bài viết"
            message={error}
            onRetry={() => setReloadTick((n) => n + 1)}
          />
        ) : detail ? (
          <>
            <h2 id={headingId} className="news-detail-title">
              {detail.title}
            </h2>

            <div className="news-detail-meta">
              <span className="news-detail-meta-item">
                <Shield size={14} aria-hidden="true" />
                {detail.sourceName}
              </span>
              {dateText && (
                <>
                  <span aria-hidden="true">·</span>
                  <time className="news-detail-meta-item" dateTime={displayDate}>
                    <Calendar size={14} aria-hidden="true" />
                    {dateText}
                  </time>
                </>
              )}
              {detail.sourceUrl && (
                <>
                  <span aria-hidden="true">·</span>
                  <a
                    className="news-detail-meta-item news-detail-link"
                    href={detail.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink size={14} aria-hidden="true" />
                    Xem bài gốc
                  </a>
                </>
              )}
              {detail.attachmentUrl && (
                <>
                  <span aria-hidden="true">·</span>
                  <a
                    className="news-detail-meta-item news-detail-link"
                    href={detail.attachmentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Paperclip size={14} aria-hidden="true" />
                    Tệp đính kèm (PDF)
                  </a>
                </>
              )}
            </div>

            <div
              className="news-detail-tabs"
              role="tablist"
              aria-label="Chế độ đọc bài viết"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "summary"}
                className={`news-detail-tab ${activeTab === "summary" ? "is-active" : ""}`}
                onClick={() => setActiveTab("summary")}
              >
                Tóm tắt
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "content"}
                className={`news-detail-tab ${activeTab === "content" ? "is-active" : ""}`}
                onClick={() => setActiveTab("content")}
              >
                Nội dung
              </button>
            </div>

            {detail.imageUrl && activeTab === "content" && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={detail.imageUrl}
                alt={detail.title}
                className="news-detail-cover"
              />
            )}

            {activeTab === "summary" ? (
              <div className="news-detail-summary-box">
                {summaryText ? (
                  <p>{summaryText}</p>
                ) : (
                  <p className="news-panel-note">
                    Bài viết chưa có phần tóm tắt riêng.
                  </p>
                )}
              </div>
            ) : (
              <div className="news-detail-content">
                {paragraphs.length > 0 ? (
                  paragraphs.map((text, idx) => <p key={idx}>{text}</p>)
                ) : (
                  <p className="news-panel-note">
                    Bài viết chưa có nội dung chi tiết.
                  </p>
                )}
              </div>
            )}
          </>
        ) : null}
      </div>

      <div className="news-detail-foot">
        <div className="news-detail-foot-actions">
          {onToggleSaved && isSaved !== undefined && (
            <button
              type="button"
              className={`news-action-btn ${isSaved ? "is-active" : ""}`}
              aria-pressed={isSaved}
              onClick={() => onToggleSaved(postId)}
            >
              <Bookmark size={14} fill={isSaved ? "currentColor" : "none"} />
              <span>{isSaved ? "Đã lưu" : "Lưu"}</span>
            </button>
          )}
          {onToggleRead && isRead !== undefined && (
            <button
              type="button"
              className={`news-action-btn ${isRead ? "is-active" : ""}`}
              aria-pressed={isRead}
              onClick={() => onToggleRead(postId)}
            >
              <CheckCircle2 size={14} />
              <span>{isRead ? "Đã đọc" : "Đánh dấu đã đọc"}</span>
            </button>
          )}
        </div>

        <button type="button" className="news-close-cta" onClick={onClose}>
          Đóng
        </button>
      </div>
    </div>
  );
}

/** Khung chi tiết cố định bên phải cho màn hình máy tính (>=1280px). */
export function NewsDetailPanel(
  props: NewsDetailCommonProps & { headerExtra?: React.ReactNode },
) {
  const { postId, onClose } = props;

  useEffect(() => {
    if (!postId) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [postId, onClose]);

  if (!postId) return null;

  return (
    <section
      className="news-detail-panel"
      aria-labelledby="news-detail-panel-title"
    >
      <NewsDetailContent {...props} headingId="news-detail-panel-title" />
    </section>
  );
}

/** Cửa sổ chi tiết dùng cho màn hình dưới 1280px (toàn màn hình trên điện thoại). */
export default function NewsDetailModal(props: NewsDetailCommonProps) {
  const { postId, onClose } = props;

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

  if (!postId) return null;

  return (
    <div
      className="news-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="news-detail-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="news-modal-dialog">
        <NewsDetailContent {...props} headingId="news-detail-modal-title" />
      </div>
    </div>
  );
}
