import Link from "next/link";
import {
  DataSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/ui/DataStates";
import { NEWS_CATEGORY_LABELS, type NewsPost } from "@/lib/mock/dashboard";
import "./overview-pixel.css";

/**
 * Khối hiển thị 3 tin tức mới nhất từ Học viện trên trang Tổng quan (/dashboard).
 */

interface LatestNewsCardProps {
  posts: NewsPost[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export default function LatestNewsCard({
  posts,
  loading = false,
  error = null,
  onRetry,
}: LatestNewsCardProps) {
  return (
    <section className="ov-box ov-panel" aria-labelledby="ov-news-title">
      <div className="ov-panel-head">
        <h2 className="ov-panel-title" id="ov-news-title">
          Tin mới nhất
        </h2>
        <Link href="/dashboard/news" className="ov-link">
          Xem tất cả ›
        </Link>
      </div>

      {loading ? (
        <DataSkeleton variant="list" count={3} />
      ) : error ? (
        <ErrorState
          title="Không thể tải tin mới nhất"
          message={error}
          onRetry={onRetry ?? (() => {})}
        />
      ) : posts.length === 0 ? (
        <EmptyState
          title="Chưa có tin tức mới"
          description="Hiện chưa có thông báo nào từ Học viện."
        />
      ) : (
        <div className="ov-list">
          {posts.slice(0, 3).map((post) => (
            <Link
              key={post.id}
              href={`/dashboard/news?post=${encodeURIComponent(post.id)}`}
              className="ov-news-row"
            >
              <span className="ov-news-chips">
                {post.isNew && <span className="ov-pill ov-pill--new">Mới</span>}
                <span className={`ov-pill ov-pill--${post.category}`}>
                  {NEWS_CATEGORY_LABELS[post.category]}
                </span>
              </span>
              <span className="ov-ell">{post.title}</span>
              <span className="ov-date">
                {new Date(post.publishedAt).toLocaleDateString("vi-VN", {
                  day: "2-digit",
                  month: "2-digit",
                })}
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
