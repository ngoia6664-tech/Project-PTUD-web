import Link from "next/link";
import { Newspaper, Pin } from "lucide-react";
import {
  DataSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/ui/DataStates";
import { NEWS_CATEGORY_LABELS, type NewsPost } from "@/lib/mock/dashboard";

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
    <section className="dash-card">
      <div className="dash-card-head">
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <h2 className="dash-card-title">
            <Newspaper size={19} color="#8b1218" />
            3 tin mới nhất
          </h2>
        </div>
        <Link
          href="/dashboard/news"
          className="dash-btn dash-btn--outline-crimson dash-btn--sm"
        >
          Tất cả tin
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
        <div className="dash-mini-news-list">
          {posts.slice(0, 3).map((post) => (
            <Link
              key={post.id}
              href={`/dashboard/news?post=${encodeURIComponent(post.id)}`}
              className="dash-mini-news-item"
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                {post.isPinned && (
                  <span className="dash-badge dash-badge--gold">
                    <Pin size={11} />
                    Ghim
                  </span>
                )}
                {post.isNew && (
                  <span className="dash-badge dash-badge--crimson">Mới</span>
                )}
                <span className="dash-badge">
                  {NEWS_CATEGORY_LABELS[post.category]}
                </span>
              </div>
              <strong style={{ fontSize: "0.9rem", color: "#1e1916" }}>
                {post.title}
              </strong>
              <span style={{ fontSize: "0.76rem", color: "#6e6359" }}>
                {post.sourceName} •{" "}
                {new Date(post.publishedAt).toLocaleDateString("vi-VN")}
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
