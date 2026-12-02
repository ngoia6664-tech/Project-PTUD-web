"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Award,
  Bookmark,
  Calendar,
  EyeOff,
  GraduationCap,
  Megaphone,
  Search,
} from "lucide-react";
import DashboardPageHeader from "@/components/dashboard/DashboardPageHeader";
import NewsCard from "@/components/dashboard/NewsCard";
import NewsDetailModal from "@/components/dashboard/NewsDetailModal";
import {
  DataSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/ui/DataStates";
import KmaSegmentedTabs from "@/components/ui/KmaSegmentedTabs";
import { useDemoState } from "@/components/ui/useDemoState";
import {
  NEWS_CATEGORY_LABELS,
  type NewsCategory,
  type NewsPost,
} from "@/lib/mock/dashboard";
import { fetchNews } from "@/lib/newsApi";

/**
 * Trang Tin tức trường (/dashboard/news) theo đặc tả A2:
 * - Page header gọn (Q1) + ô tìm kiếm
 * - Chip lọc (Tất cả, Học vụ, Học bổng, Sự kiện, Thông báo chung)
 * - Tin ghim lớn trên cùng + lưới 2 cột thẻ tin gọn + cột phải "Đã lưu" & "Chưa đọc"
 * - Trạng thái dữ liệu chỉ bật qua ?demo=loading|empty|error (KHÔNG có nút công tắc demo trên UI).
 */

type NewsFilterValue = "all" | NewsCategory;

const CATEGORY_TABS: {
  value: NewsFilterValue;
  label: string;
  icon?: typeof GraduationCap;
}[] = [
  { value: "all", label: "Tất cả" },
  { value: "hoc-vu", label: NEWS_CATEGORY_LABELS["hoc-vu"], icon: GraduationCap },
  { value: "hoc-bong", label: NEWS_CATEGORY_LABELS["hoc-bong"], icon: Award },
  { value: "su-kien", label: NEWS_CATEGORY_LABELS["su-kien"], icon: Calendar },
  { value: "thong-bao", label: NEWS_CATEGORY_LABELS["thong-bao"], icon: Megaphone },
];

export default function DashboardNewsPage() {
  const { demoMode, retryDemo } = useDemoState();
  const [rawPosts, setRawPosts] = useState<NewsPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());
  const [savedIds, setSavedIds] = useState<Set<string>>(() => new Set());
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<NewsFilterValue>("all");
  const [onlySaved, setOnlySaved] = useState(false);
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [selectedPostPreview, setSelectedPostPreview] =
    useState<NewsPost | null>(null);

  // Hỗ trợ mở thẳng modal chi tiết khi đi từ khối "3 tin mới nhất" (?post=<id>)
  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      const postParam = new URLSearchParams(window.location.search).get("post");
      if (postParam && postParam.trim() !== "") {
        setSelectedPostId(postParam.trim());
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handleOpenDetail = useCallback((post: NewsPost) => {
    setSelectedPostPreview(post);
    setSelectedPostId(post.id);
  }, []);

  const handleCloseDetail = useCallback(() => {
    setSelectedPostId(null);
    setSelectedPostPreview(null);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (url.searchParams.has("post")) {
        url.searchParams.delete("post");
        window.history.replaceState({}, "", url.pathname + url.search);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadNews() {
      try {
        const data = await fetchNews(
          category === "all" ? {} : { category },
        );
        if (cancelled) return;
        setRawPosts(data);
        setError(null);
      } catch (err: unknown) {
        if (cancelled) return;
        const message =
          err instanceof Error && err.message
            ? err.message
            : "Hệ thống chưa kết nối được với nguồn tin Học viện. Vui lòng thử lại.";
        setError(message);
        setRawPosts([]);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadNews();
    return () => {
      cancelled = true;
    };
  }, [category, reloadTick]);

  function handleCategoryChange(next: NewsFilterValue) {
    if (next === category) return;
    setLoading(true);
    setError(null);
    setCategory(next);
  }

  function handleRetry() {
    retryDemo();
    setLoading(true);
    setError(null);
    setReloadTick((n) => n + 1);
  }

  function handleToggleRead(id: string) {
    setReadIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function handleToggleSaved(id: string) {
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  const posts = rawPosts.map((item) => ({
    ...item,
    isRead: readIds.has(item.id),
    isSaved: savedIds.has(item.id),
  }));

  const savedPosts = posts.filter((p) => p.isSaved);
  const unreadPosts = posts.filter((p) => !p.isRead);
  const keyword = query.trim().toLowerCase();

  const visiblePosts = posts
    .filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (onlySaved && !item.isSaved) return false;
      if (!keyword) return true;
      return (
        item.title.toLowerCase().includes(keyword) ||
        item.summary.toLowerCase().includes(keyword) ||
        item.sourceName.toLowerCase().includes(keyword)
      );
    })
    .sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return (
        new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
    });

  const pinnedPost = visiblePosts.find((p) => p.isPinned) ?? null;
  const regularPosts = pinnedPost
    ? visiblePosts.filter((p) => p.id !== pinnedPost.id)
    : visiblePosts;

  function resetFilters() {
    setQuery("");
    setOnlySaved(false);
    retryDemo();
    if (category !== "all") {
      setLoading(true);
      setError(null);
      setCategory("all");
    } else if (rawPosts.length === 0 || error !== null) {
      setLoading(true);
      setError(null);
      setReloadTick((n) => n + 1);
    }
  }

  const isLoading = demoMode === "loading" || (demoMode === "normal" && loading);
  const isError = demoMode === "error" || (demoMode === "normal" && error !== null);
  const isEmpty = demoMode === "empty" || visiblePosts.length === 0;

  return (
    <>
      <DashboardPageHeader
        breadcrumbs={[
          { label: "Tổng quan", href: "/dashboard" },
          { label: "Tin tức" },
        ]}
        title="Tin tức"
        titleHighlight="KMA"
        description="Thông báo học vụ, học bổng, sự kiện và tin mới nhất từ Học viện Kỹ thuật Mật mã."
        actions={
          <div className="dash-hero-search" style={{ minWidth: 280 }}>
            <Search size={16} color="#5c5249" />
            <input
              type="search"
              placeholder="Tìm tin tức, học bổng..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Tìm kiếm tin tức"
            />
          </div>
        }
      />

      <main className="dash-main">
        <div className="dash-stack">
          {/* Hàng chip lọc theo loại tin với 1 pill đỏ trượt mượt */}
          <div className="dash-news-filter-row">
            <KmaSegmentedTabs
              ariaLabel="Lọc theo loại tin"
              value={category}
              onChange={handleCategoryChange}
              options={CATEGORY_TABS.map((tab) => {
                const Icon = tab.icon;
                return {
                  value: tab.value,
                  label: tab.label,
                  icon: Icon ? <Icon size={15} /> : undefined,
                };
              })}
            />

            <button
              type="button"
              aria-pressed={onlySaved}
              className={`dash-chip ${onlySaved ? "dash-chip--active" : ""}`}
              onClick={() => setOnlySaved((v) => !v)}
            >
              <Bookmark size={14} />
              Bài đã lưu: <strong>{savedPosts.length}</strong>
            </button>
          </div>

          {demoMode === "loading" ? (
            <DataSkeleton variant="cards" count={4} />
          ) : isError ? (
            <ErrorState
              title="Không thể tải tin tức KMA"
              message={
                demoMode === "error"
                  ? "Hệ thống chưa kết nối được với nguồn tin Học viện. Vui lòng thử lại."
                  : (error ??
                    "Hệ thống chưa kết nối được với nguồn tin Học viện. Vui lòng thử lại.")
              }
              onRetry={handleRetry}
            />
          ) : demoMode === "empty" ? (
            <EmptyState
              title="Chưa có tin tức phù hợp"
              description="Thử thay đổi từ khóa tìm kiếm hoặc đặt lại bộ lọc danh mục để xem tất cả thông báo."
              actionLabel="Đặt lại bộ lọc"
              onAction={resetFilters}
            />
          ) : (
            <div className="dash-news-layout">
              <div className="dash-stack" style={{ gap: 18 }}>
                {isLoading ? (
                  <DataSkeleton variant="cards" count={4} />
                ) : isEmpty ? (
                  <EmptyState
                    title="Chưa có tin tức phù hợp"
                    description="Thử thay đổi từ khóa tìm kiếm hoặc đặt lại bộ lọc danh mục để xem tất cả thông báo."
                    actionLabel="Đặt lại bộ lọc"
                    onAction={resetFilters}
                  />
                ) : (
                  <>
                    {pinnedPost && (
                      <NewsCard
                        post={pinnedPost}
                        featured
                        onToggleRead={handleToggleRead}
                        onToggleSaved={handleToggleSaved}
                        onViewDetail={handleOpenDetail}
                      />
                    )}

                    {regularPosts.length > 0 && (
                      <div className="dash-news-grid-2 kma-stagger">
                        {regularPosts.map((post) => (
                          <NewsCard
                            key={post.id}
                            post={post}
                            onToggleRead={handleToggleRead}
                            onToggleSaved={handleToggleSaved}
                            onViewDetail={handleOpenDetail}
                          />
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Cột phải: Đã lưu + Chưa đọc theo đặc tả A2 */}
              <aside className="dash-stack" style={{ gap: 16 }}>
                <section className="dash-card">
                  <div className="dash-card-head" style={{ marginBottom: 12 }}>
                    <h2 className="dash-card-title" style={{ fontSize: "1.02rem" }}>
                      <Bookmark size={17} color="#8b1218" />
                      Đã lưu ({savedPosts.length})
                    </h2>
                  </div>

                  {savedPosts.length === 0 ? (
                    <p style={{ margin: 0, fontSize: "0.84rem", color: "#5c5249" }}>
                      Chưa có bài viết nào được lưu.
                    </p>
                  ) : (
                    <div className="dash-mini-news-list">
                      {savedPosts.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className="dash-mini-news-item"
                          style={{ textAlign: "left", cursor: "pointer" }}
                          onClick={() => handleOpenDetail(item)}
                        >
                          <strong style={{ fontSize: "0.84rem" }}>
                            {item.title}
                          </strong>
                          <span style={{ fontSize: "0.75rem", color: "#5c5249" }}>
                            {item.sourceName}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                <section className="dash-card">
                  <div className="dash-card-head" style={{ marginBottom: 12 }}>
                    <h2 className="dash-card-title" style={{ fontSize: "1.02rem" }}>
                      <EyeOff size={17} color="#7d5616" />
                      Chưa đọc ({unreadPosts.length})
                    </h2>
                  </div>

                  {unreadPosts.length === 0 ? (
                    <p style={{ margin: 0, fontSize: "0.84rem", color: "#156843" }}>
                      Bạn đã đọc tất cả tin tức mới.
                    </p>
                  ) : (
                    <div className="dash-mini-news-list">
                      {unreadPosts.slice(0, 4).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className="dash-mini-news-item"
                          style={{ textAlign: "left", cursor: "pointer" }}
                          onClick={() => handleToggleRead(item.id)}
                        >
                          <strong style={{ fontSize: "0.84rem" }}>
                            {item.title}
                          </strong>
                          <span style={{ fontSize: "0.75rem", color: "#8b1218" }}>
                            Nhấn để đánh dấu đã đọc
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </aside>
            </div>
          )}
        </div>
      </main>

      <NewsDetailModal
        postId={selectedPostId}
        preview={
          selectedPostPreview ??
          (selectedPostId
            ? (posts.find((p) => p.id === selectedPostId) ?? null)
            : null)
        }
        onClose={handleCloseDetail}
      />
    </>
  );
}
