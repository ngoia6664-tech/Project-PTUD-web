"use client";

import { foxyReact } from "@/lib/foxyReact";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { Bookmark, EyeOff } from "lucide-react";
import NewsHero from "@/components/dashboard/NewsHero";
import NewsCard from "@/components/dashboard/NewsCard";
import NewsDetailModal from "@/components/dashboard/NewsDetailModal";
import "@/components/dashboard/news-pixel.css";
import {
  DataSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/ui/DataStates";
import { useDemoState } from "@/components/ui/useDemoState";
import LoadMore, { usePagedSlice } from "@/components/ui/LoadMore";
import ScrollTopButton from "@/components/ui/ScrollTopButton";
import {
  NEWS_CATEGORY_LABELS,
  type NewsCategory,
  type NewsPost,
} from "@/lib/mock/dashboard";
import {
  fetchNews,
  fetchNewsState,
  updateNewsState,
  type NewsStateProperty,
} from "@/lib/newsApi";

/**
 * Bảng tin trường: tin mới ghim trên bảng, tab hồ sơ và các hàng giấy.
 * Giữ luồng tìm kiếm, lọc, lưu/đọc và cột phải "Đã lưu" & "Chưa đọc".
 * - Trạng thái dữ liệu chỉ bật qua ?demo=loading|empty|error (KHÔNG có nút công tắc demo trên UI).
 */

type NewsFilterValue = "all" | NewsCategory;

const MOBILE_VIEWPORT = "(max-width: 1279px)";
function subscribeToMobileViewport(onChange: () => void) {
  const viewport = window.matchMedia(MOBILE_VIEWPORT);
  viewport.addEventListener("change", onChange);
  return () => viewport.removeEventListener("change", onChange);
}
const getMobileViewport = () => window.matchMedia(MOBILE_VIEWPORT).matches;
const getServerViewport = () => false;

const CATEGORY_TABS: {
  value: NewsFilterValue;
  label: string;
}[] = [
  { value: "all", label: "Tất cả" },
  { value: "hoc-vu", label: NEWS_CATEGORY_LABELS["hoc-vu"] },
  { value: "hoc-bong", label: NEWS_CATEGORY_LABELS["hoc-bong"] },
  { value: "su-kien", label: NEWS_CATEGORY_LABELS["su-kien"] },
  { value: "thong-bao", label: NEWS_CATEGORY_LABELS["thong-bao"] },
];

export default function DashboardNewsPage() {
  const { demoMode, retryDemo } = useDemoState();
  const [rawPosts, setRawPosts] = useState<NewsPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());
  const [savedIds, setSavedIds] = useState<Set<string>>(() => new Set());
  const [actionError, setActionError] = useState<string | null>(null);
  const pendingActionsRef = useRef<Set<string>>(new Set());
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<NewsFilterValue>("all");
  const [onlySaved, setOnlySaved] = useState(false);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const isMobile = useSyncExternalStore(subscribeToMobileViewport, getMobileViewport, getServerViewport);
  const categoryTabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const notesPanelRef = useRef<HTMLDivElement>(null);
  const listIntroPlayed = useRef(false);
  const fromHeight = useRef<number | null>(null);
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
    return () => {
      if (errorTimerRef.current) {
        clearTimeout(errorTimerRef.current);
      }
    };
  }, []);

  const showActionError = useCallback((message: string) => {
    setActionError(message);
    if (errorTimerRef.current) {
      clearTimeout(errorTimerRef.current);
    }
    errorTimerRef.current = setTimeout(() => {
      setActionError(null);
      errorTimerRef.current = null;
    }, 4000);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadNews() {
      try {
        const [data, newsState] = await Promise.all([
          fetchNews(category === "all" ? {} : { category }),
          fetchNewsState(),
        ]);
        if (cancelled) return;

        const nextReadIds = new Set<string>();
        const nextSavedIds = new Set<string>();
        for (const item of newsState) {
          const idStr = String(item.news_id);
          if (item.marked) nextReadIds.add(idStr);
          if (item.saved) nextSavedIds.add(idStr);
        }

        setReadIds(nextReadIds);
        setSavedIds(nextSavedIds);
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
    // Không bật khung chờ: giữ danh sách cũ (mờ đi) cho tới khi có dữ liệu mới, rồi đổi chiều cao mượt một lần.
    const panel = notesPanelRef.current;
    if (panel && !isLoading) {
      fromHeight.current = panel.offsetHeight;
      panel.classList.add("news-notes-panel--switching");
    }
    setError(null);
    setCategory(next);
  }

  function handleRetry() {
    retryDemo();
    setLoading(true);
    setError(null);
    setReloadTick((n) => n + 1);
  }

  async function toggleNewsProperty(id: string, property: NewsStateProperty) {
    const actionKey = `${id}:${property}`;
    if (pendingActionsRef.current.has(actionKey)) {
      return;
    }

    const isSavedAction = property === "saved";
    const prevValue = isSavedAction ? savedIds.has(id) : readIds.has(id);
    const nextValue = !prevValue;
    const setTargetIds = isSavedAction ? setSavedIds : setReadIds;

    pendingActionsRef.current.add(actionKey);
    setActionError(null);

    setTargetIds((prev) => {
      const next = new Set(prev);
      if (nextValue) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });

    try {
      const updated = await updateNewsState(id, property, nextValue);
      const confirmedValue = isSavedAction ? updated.saved : updated.marked;
      if (confirmedValue) foxyReact("success", isSavedAction ? "Đã lưu tin này!" : "Đã đánh dấu đã đọc!");
      setTargetIds((prev) => {
        const next = new Set(prev);
        if (confirmedValue) {
          next.add(id);
        } else {
          next.delete(id);
        }
        return next;
      });
    } catch (err: unknown) {
      setTargetIds((prev) => {
        const next = new Set(prev);
        if (prevValue) {
          next.add(id);
        } else {
          next.delete(id);
        }
        return next;
      });
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Không thể cập nhật trạng thái bài viết. Vui lòng thử lại.";
      showActionError(message);
      foxyReact("error", "Chưa cập nhật được tin.");
    } finally {
      pendingActionsRef.current.delete(actionKey);
    }
  }

  function handleToggleRead(id: string) {
    void toggleNewsProperty(id, "marked");
  }

  function handleToggleSaved(id: string) {
    void toggleNewsProperty(id, "saved");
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
      if (isMobile && onlyUnread && item.isRead) return false;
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

  const { visibleItems: pagedPosts, remaining, loadMore } = usePagedSlice(
    visiblePosts,
    10,
    JSON.stringify([category, query, onlySaved, onlyUnread, isMobile]),
  );

  function handleLoadMore() {
    const nextIndex = pagedPosts.length + 1;
    loadMore();
    // New rows appear before the load button; put keyboard users at the first new title.
    window.requestAnimationFrame(() => {
      notesPanelRef.current
        ?.querySelector<HTMLButtonElement>(`.news-notes-list > :nth-child(${nextIndex}) .dash-news-title-btn`)
        ?.focus();
    });
  }

  function resetFilters() {
    setQuery("");
    setOnlySaved(false);
    setOnlyUnread(false);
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

  // Dữ liệu mới vừa về: đổi chiều cao khối từ cũ sang mới (cả tăng lẫn giảm) thay vì nhảy.
  useLayoutEffect(() => {
    const from = fromHeight.current;
    const panel = notesPanelRef.current;
    if (from === null || !panel) return;
    fromHeight.current = null;
    panel.classList.remove("news-notes-panel--switching");
    panel.style.height = "";
    const to = panel.offsetHeight;
    if (Math.abs(to - from) < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    panel.style.height = `${from}px`;
    panel.style.overflow = "clip";
    void panel.offsetHeight;
    panel.style.height = `${to}px`;
    const timer = window.setTimeout(() => {
      panel.style.height = "";
      panel.style.overflow = "";
    }, 400);
    return () => {
      window.clearTimeout(timer);
      panel.style.height = "";
      panel.style.overflow = "";
    };
  }, [rawPosts]);

  useEffect(() => {
    if (isLoading || isError || isEmpty || listIntroPlayed.current) return;
    listIntroPlayed.current = true;
    const panel = notesPanelRef.current;
    panel?.classList.add("news-notes-panel--enter");
    const timer = window.setTimeout(() => panel?.classList.remove("news-notes-panel--enter"), 800);
    return () => {
      window.clearTimeout(timer);
      panel?.classList.remove("news-notes-panel--enter");
    };
  }, [isLoading, isError, isEmpty, category, query, onlySaved]);

  return (
    <div className="pg-news">
      <NewsHero
        posts={isLoading || isError || demoMode === "empty" ? [] : posts}
        unreadCount={unreadPosts.length}
        query={query}
        onQueryChange={setQuery}
        onViewDetail={handleOpenDetail}
        emptyNote={isLoading ? "Đang ghim những tin mới..." : isError ? "Bảng tin đang chờ kết nối lại." : "Chưa có tin mới trên bảng."}
      />

      <main className="dash-main">
        <div className="dash-stack">
          {/* Tab hồ sơ: phím mũi tên đổi tiêu điểm, Enter/Space chọn danh mục. */}
          <div className="dash-news-filter-row">
            <div className="news-mobile-filters" role="group" aria-label="Lọc theo trạng thái bài viết">
              <button
                type="button"
                className="kma-mobile-control news-mobile-filter"
                aria-pressed={onlyUnread}
                aria-controls="news-notes-panel"
                onClick={() => setOnlyUnread((value) => !value)}
              >
                <EyeOff size={16} aria-hidden="true" />
                <span>Chưa đọc (<strong>{unreadPosts.length}</strong>)</span>
              </button>
              <button
                type="button"
                className="kma-mobile-control news-mobile-filter"
                aria-pressed={onlySaved}
                aria-controls="news-notes-panel"
                onClick={() => setOnlySaved((value) => !value)}
              >
                <Bookmark size={16} aria-hidden="true" />
                <span>Đã lưu (<strong>{savedPosts.length}</strong>)</span>
              </button>
            </div>
            <div className="news-folder-tabs" role="tablist" aria-label="Lọc theo loại tin">
              {CATEGORY_TABS.map((tab, index) => {
                const count = isLoading || isError || demoMode === "empty" || (category !== "all" && tab.value !== category)
                  ? null
                  : tab.value === "all" ? unreadPosts.length : unreadPosts.filter((post) => post.category === tab.value).length;
                return (
                  <button
                    key={tab.value}
                    ref={(element) => { categoryTabRefs.current[index] = element; }}
                    type="button"
                    id={`news-tab-${tab.value}`}
                    role="tab"
                    aria-selected={category === tab.value}
                    aria-controls="news-notes-panel"
                    tabIndex={category === tab.value ? 0 : -1}
                    className="news-folder-tab"
                    data-category={tab.value}
                    onClick={() => handleCategoryChange(tab.value)}
                    onKeyDown={(event) => {
                      let nextIndex: number;
                      if (event.key === "ArrowRight") nextIndex = (index + 1) % CATEGORY_TABS.length;
                      else if (event.key === "ArrowLeft") nextIndex = (index - 1 + CATEGORY_TABS.length) % CATEGORY_TABS.length;
                      else if (event.key === "Home") nextIndex = 0;
                      else if (event.key === "End") nextIndex = CATEGORY_TABS.length - 1;
                      else return;
                      event.preventDefault();
                      categoryTabRefs.current[nextIndex]?.focus();
                    }}
                  >
                    {tab.label}<span className="news-tab-count" data-hidden={count === null} aria-hidden={count === null}> ({count ?? 0})</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-pressed={onlySaved}
              className={`dash-chip news-desktop-saved-filter ${onlySaved ? "dash-chip--active" : ""}`}
              onClick={() => setOnlySaved((v) => !v)}
            >
              <Bookmark size={14} />
              Bài đã lưu: <strong>{savedPosts.length}</strong>
            </button>
          </div>

          <div
            ref={notesPanelRef}
            id="news-notes-panel"
            className="news-notes-panel"
            role="tabpanel"
            aria-labelledby={`news-tab-${category}`}
            tabIndex={0}
          >
            {actionError && <div role="alert" className="news-pixel-alert">{actionError}</div>}
            {demoMode === "loading" ? (
              <DataSkeleton variant="list" count={4} />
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
                    <DataSkeleton variant="list" count={4} />
                  ) : isEmpty ? (
                    <EmptyState
                      title="Chưa có tin tức phù hợp"
                      description="Thử thay đổi từ khóa tìm kiếm hoặc đặt lại bộ lọc danh mục để xem tất cả thông báo."
                      actionLabel="Đặt lại bộ lọc"
                      onAction={resetFilters}
                    />
                  ) : (
                    <>
                      <div id="news-post-list" className="dash-news-grid-2 news-notes-list">
                        {(isMobile ? pagedPosts : visiblePosts).map((post) => (
                          <NewsCard
                            key={post.id}
                            post={post}
                            onToggleRead={handleToggleRead}
                            onToggleSaved={handleToggleSaved}
                            onViewDetail={handleOpenDetail}
                          />
                        ))}
                      </div>
                      <div className="news-mobile-pagination">
                        <LoadMore remaining={remaining} onClick={handleLoadMore} controls="news-post-list" />
                        <p className="news-pagination-status" role="status">
                          Đang hiển thị {pagedPosts.length} / {visiblePosts.length} tin
                        </p>
                      </div>
                    </>
                  )}
                </div>

                {/* Cột phải: Đã lưu + Chưa đọc theo đặc tả A2 */}
                <aside className="dash-stack news-desktop-panels" style={{ gap: 16 }}>
                  <section className="dash-card news-pixel-panel">
                    <div className="dash-card-head" style={{ marginBottom: 12 }}>
                      <h2 className="dash-card-title" style={{ fontSize: "1.02rem" }}>
                        <Bookmark size={17} />
                        Đã lưu <span className="news-pixel-count">{savedPosts.length}</span>
                      </h2>
                    </div>

                    {savedPosts.length === 0 ? (
                      <p className="news-pixel-panel-note">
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
                            <span className="news-pixel-panel-meta">
                              {item.sourceName}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className="dash-card news-pixel-panel">
                    <div className="dash-card-head" style={{ marginBottom: 12 }}>
                      <h2 className="dash-card-title" style={{ fontSize: "1.02rem" }}>
                        <EyeOff size={17} />
                        Chưa đọc <span className="news-pixel-count">{unreadPosts.length}</span>
                      </h2>
                    </div>

                    {unreadPosts.length === 0 ? (
                      <p className="news-pixel-panel-note news-pixel-panel-note--done">
                        Bạn đã đọc tất cả tin tức mới.
                      </p>
                    ) : (
                      <div className="dash-mini-news-list">
                        {unreadPosts.map((item) => (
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
                            <span className="news-pixel-panel-meta">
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
        </div>
      </main>

      <ScrollTopButton />

      <NewsDetailModal
        postId={selectedPostId}
        preview={
          selectedPostPreview ??
          (selectedPostId
            ? (posts.find((p) => p.id === selectedPostId) ?? null)
            : null)
        }
        onClose={handleCloseDetail}
        isRead={loading ? undefined : selectedPostId ? readIds.has(selectedPostId) : false}
        onToggleRead={handleToggleRead}
      />

      <style jsx>{`
        .news-mobile-filters,
        .news-mobile-pagination { display: none; }

        @media (max-width: 1279px) {
          .pg-news .dash-news-filter-row { flex-direction: column; align-items: stretch; gap: 0; }
          .pg-news .news-mobile-filters { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; width: 100%; padding-bottom: 12px; }
          .pg-news .news-mobile-filter { min-width: 0; gap: 6px; padding-inline: 8px; font-size: 0.8125rem; }
          .pg-news .news-mobile-filter strong { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
          .pg-news .news-mobile-filter[aria-pressed="true"] { border-color: var(--gold); background: var(--nav-active-bg); color: var(--nav-active-text); }
          .pg-news .news-desktop-saved-filter,
          .pg-news .news-desktop-panels { display: none; }
          .pg-news .news-mobile-pagination { display: block; }
          .pg-news .news-pagination-status { margin: 10px 0 0; color: var(--text-sub); font: 400 0.8125rem / 1.5 var(--font-sans); text-align: center; font-variant-numeric: tabular-nums; }
          .pg-news :global(.news-folder-tab) { min-height: 44px; }
          .pg-news .news-folder-tabs { scrollbar-width: none; }
          .pg-news .news-folder-tabs::-webkit-scrollbar { display: none; }
          .pg-news :global(.news-note-actions button),
          .pg-news :global(.dash-news-card-footer > .dash-btn) { min-height: 44px; }
        }
      `}</style>
    </div>
  );
}
