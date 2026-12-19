"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  Bookmark,
  CheckCircle2,
  EyeOff,
  LayoutGrid,
  Newspaper,
  Pin,
  Search,
  TableProperties,
  X,
} from "lucide-react";
import { foxyReact } from "@/lib/foxyReact";
import NewsCard, { NewsReadMark } from "@/components/dashboard/NewsCard";
import NewsDetailModal, {
  NewsDetailPanel,
} from "@/components/dashboard/NewsDetailModal";
import NewsStatsStrip from "@/components/dashboard/NewsStatsStrip";
import NewsTable, {
  type NewsTimeGroup,
} from "@/components/dashboard/NewsTable";
import "@/components/dashboard/news-pixel.css";
import {
  DataSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/ui/DataStates";
import { useDemoState } from "@/components/ui/useDemoState";
import Pagination, { usePagination } from "@/components/ui/Pagination";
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
 * Tab Tin tức (/dashboard/news) theo phong cách Neo-brutalism "hồ sơ tra cứu":
 * - Dải 4 số liệu pastel (Tổng, Chưa đọc, Đã lưu, Tuần này).
 * - Tab loại tin kèm số chưa đọc + phím mũi tên, ô tìm kiếm, lọc Chưa đọc / Đã lưu.
 * - Chuyển Thẻ / Bảng (>=1024px, lưu localStorage["kma-news-view"]).
 * - Dải Ghim trên cùng (tối đa 3 tin, không lặp bên dưới) + nhóm thời gian (Hôm nay / Tuần này / Cũ hơn).
 * - Khung chi tiết sticky bên phải (>=1280px) hoặc NewsDetailModal (<1280px), dùng chung phần thân.
 */

type NewsFilterValue = "all" | NewsCategory;
type NewsViewMode = "card" | "table";

const VIEW_STORAGE_KEY = "kma-news-view";
const DESKTOP_SPLIT_QUERY = "(min-width: 1280px)";
const TABLE_ALLOWED_QUERY = "(min-width: 1024px)";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function makeMediaStore(query: string) {
  return {
    subscribe(onChange: () => void) {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    getSnapshot() {
      return window.matchMedia(query).matches;
    },
    getServerSnapshot() {
      return false;
    },
  };
}

const desktopSplitStore = makeMediaStore(DESKTOP_SPLIT_QUERY);
const tableAllowedStore = makeMediaStore(TABLE_ALLOWED_QUERY);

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

function groupPostsByTime(posts: NewsPost[], nowMs: number | null): NewsTimeGroup[] {
  if (nowMs === null) {
    return posts.length > 0
      ? [{ key: "older", label: "Danh sách tin", posts }]
      : [];
  }

  const todayStart = new Date(nowMs);
  todayStart.setHours(0, 0, 0, 0);
  const todayStartMs = todayStart.getTime();
  const weekCutoffMs = nowMs - SEVEN_DAYS_MS;

  const today: NewsPost[] = [];
  const week: NewsPost[] = [];
  const older: NewsPost[] = [];

  for (const post of posts) {
    const t = new Date(post.publishedAt).getTime();
    if (!Number.isFinite(t)) {
      older.push(post);
    } else if (t >= todayStartMs) {
      today.push(post);
    } else if (t >= weekCutoffMs) {
      week.push(post);
    } else {
      older.push(post);
    }
  }

  const groups: NewsTimeGroup[] = [];
  if (today.length > 0) groups.push({ key: "today", label: "Hôm nay", posts: today });
  if (week.length > 0) groups.push({ key: "week", label: "Tuần này", posts: week });
  if (older.length > 0) groups.push({ key: "older", label: "Cũ hơn", posts: older });
  return groups;
}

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
  // Tin đã lưu luôn là tin đã đọc, nên hai lọc loại trừ nhau (bật cùng lúc luôn ra rỗng)
  const toggleUnread = () => { setOnlySaved(false); setOnlyUnread((v) => !v); };
  const toggleSaved = () => { setOnlyUnread(false); setOnlySaved((v) => !v); };
  const [viewMode, setViewMode] = useState<NewsViewMode>("card");
  const [nowMs, setNowMs] = useState<number | null>(null);

  const isDesktopSplit = useSyncExternalStore(
    desktopSplitStore.subscribe,
    desktopSplitStore.getSnapshot,
    desktopSplitStore.getServerSnapshot,
  );
  const isTableAllowed = useSyncExternalStore(
    tableAllowedStore.subscribe,
    tableAllowedStore.getSnapshot,
    tableAllowedStore.getServerSnapshot,
  );

  const categoryTabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const listWrapRef = useRef<HTMLDivElement>(null);

  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [selectedPostPreview, setSelectedPostPreview] =
    useState<NewsPost | null>(null);

  // Đọc mốc thời gian hiện tại và chế độ xem đã lưu sau khi mount để tránh lệch SSR/hydrate
  useEffect(() => {
    const t = window.setTimeout(() => {
      setNowMs(Date.now());
      try {
        const stored = localStorage.getItem(VIEW_STORAGE_KEY);
        if (stored === "card" || stored === "table") {
          setViewMode(stored);
        }
      } catch {
        /* localStorage bị chặn: giữ mặc định Thẻ */
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  // Hỗ trợ mở thẳng chi tiết khi đi từ link ?post=<id>
  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      const postParam = new URLSearchParams(window.location.search).get("post");
      if (postParam && postParam.trim() !== "") {
        setSelectedPostId(postParam.trim());
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  function handleChangeView(next: NewsViewMode) {
    setViewMode(next);
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, next);
    } catch {
      /* bỏ qua nếu không lưu được */
    }
  }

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
      if (confirmedValue) {
        foxyReact(
          "success",
          isSavedAction ? "Đã lưu tin này!" : "Đã đánh dấu đã đọc!",
        );
      }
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

  const posts = useMemo(
    () =>
      rawPosts.map((item) => ({
        ...item,
        isRead: readIds.has(item.id),
        isSaved: savedIds.has(item.id),
      })),
    [rawPosts, readIds, savedIds],
  );

  const savedPosts = useMemo(() => posts.filter((p) => p.isSaved), [posts]);
  const unreadPosts = useMemo(() => posts.filter((p) => !p.isRead), [posts]);

  // Ngày đăng của tin mới nhất (dd/mm) cho thẻ thứ 4
  const newestDate = useMemo(() => {
    let max = -Infinity;
    for (const p of posts) {
      const t = new Date(p.publishedAt).getTime();
      if (Number.isFinite(t) && t > max) max = t;
    }
    if (max === -Infinity) return null;
    const d = new Date(max);
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
  }, [posts]);

  const keyword = query.trim().toLowerCase();

  const visiblePosts = useMemo(
    () =>
      posts
        .filter((item) => {
          if (category !== "all" && item.category !== category) return false;
          if (onlySaved && !item.isSaved) return false;
          if (onlyUnread && item.isRead) return false;
          if (!keyword) return true;
          return (
            item.title.toLowerCase().includes(keyword) ||
            item.summary.toLowerCase().includes(keyword) ||
            item.sourceName.toLowerCase().includes(keyword)
          );
        })
        .sort(
          (a, b) =>
            new Date(b.publishedAt).getTime() -
            new Date(a.publishedAt).getTime(),
        ),
    [posts, category, onlySaved, onlyUnread, keyword],
  );

  // Tối đa 3 tin ghim ở dải GHIM phía trên; không lặp lại trong danh sách bên dưới
  const pinnedPosts = useMemo(
    () => visiblePosts.filter((p) => p.isPinned).slice(0, 3),
    [visiblePosts],
  );

  const unpinnedPosts = useMemo(() => {
    if (pinnedPosts.length === 0) return visiblePosts;
    const pinnedSet = new Set(pinnedPosts.map((p) => p.id));
    return visiblePosts.filter((p) => !pinnedSet.has(p.id));
  }, [visiblePosts, pinnedPosts]);

  const { pageItems: pagedUnpinned, page, totalPages, setPage } = usePagination(
    unpinnedPosts,
    10,
    JSON.stringify([category, query, onlySaved, onlyUnread]),
  );

  const timeGroups = useMemo(
    () => groupPostsByTime(pagedUnpinned, nowMs),
    [pagedUnpinned, nowMs],
  );

  function handlePageChange(nextPage: number) {
    if (nextPage === page) return;
    setPage(nextPage);
    window.requestAnimationFrame(() => {
      // Đưa focus về danh sách mới để đọc tiếp bằng bàn phím và trình đọc màn hình.
      const list = listWrapRef.current;
      list?.focus({ preventScroll: true });
      list?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        block: "start",
      });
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
  const effectiveView: NewsViewMode = isTableAllowed ? viewMode : "card";

  const activePreview =
    selectedPostPreview ??
    (selectedPostId
      ? (posts.find((p) => p.id === selectedPostId) ?? null)
      : null);

  return (
    <div className="pg-news">
      <main className="dash-main">
        <div className="news-stack">
          {/* Tiêu đề trang + ô tìm kiếm */}
          <header className="news-head">
            <div>
              <h1 className="dash-title-plate">
                <span className="dash-title-plate-ico" aria-hidden="true">
                  <Newspaper size={20} strokeWidth={2.4} />
                </span>
                <span className="dash-title-plate-text">Tin tức</span>
              </h1>
              <p className="news-page-sub" style={{ marginTop: 8 }}>
                Hồ sơ tra cứu thông báo từ phòng ban, khoa và Đoàn – Hội KMA.
              </p>
            </div>

            <div className="news-search-box" role="search">
              <Search size={16} strokeWidth={2.5} aria-hidden="true" />
              <input
                type="search"
                className="news-search-input"
                placeholder="Tìm tiêu đề, nội dung, nguồn đăng…"
                aria-label="Tìm kiếm tin tức"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <button
                  type="button"
                  className="news-search-clear"
                  aria-label="Xóa từ khóa tìm kiếm"
                  onClick={() => setQuery("")}
                >
                  <X size={14} strokeWidth={2.6} />
                </button>
              )}
            </div>
          </header>

          {/* Dải 4 số liệu pastel (thay hero) */}
          <NewsStatsStrip
            total={demoMode === "empty" ? 0 : posts.length}
            unread={demoMode === "empty" ? 0 : unreadPosts.length}
            saved={demoMode === "empty" ? 0 : savedPosts.length}
            newestDate={demoMode === "empty" ? null : newestDate}
            loading={isLoading}
            error={isError}
            onlyUnread={onlyUnread}
            onlySaved={onlySaved}
            onShowAll={() => {
              setOnlyUnread(false);
              setOnlySaved(false);
            }}
            onToggleUnread={toggleUnread}
            onToggleSaved={toggleSaved}
          />

          {/* Hàng tab loại tin (có số chưa đọc + phím mũi tên) */}
          <div
            className="news-category-tabs"
            role="tablist"
            aria-label="Lọc theo loại tin"
          >
            {CATEGORY_TABS.map((tab, index) => {
              const count =
                isLoading ||
                isError ||
                demoMode === "empty" ||
                (category !== "all" && tab.value !== category)
                  ? null
                  : tab.value === "all"
                    ? unreadPosts.length
                    : unreadPosts.filter((post) => post.category === tab.value)
                        .length;
              return (
                <button
                  key={tab.value}
                  ref={(el) => {
                    categoryTabRefs.current[index] = el;
                  }}
                  type="button"
                  id={`news-tab-${tab.value}`}
                  role="tab"
                  aria-selected={category === tab.value}
                  aria-controls="news-panel"
                  tabIndex={category === tab.value ? 0 : -1}
                  className={`news-cat-tab ${category === tab.value ? "is-active" : ""}`}
                  data-category={tab.value}
                  onClick={() => handleCategoryChange(tab.value)}
                  onKeyDown={(event) => {
                    let nextIndex: number;
                    if (event.key === "ArrowRight") {
                      nextIndex = (index + 1) % CATEGORY_TABS.length;
                    } else if (event.key === "ArrowLeft") {
                      nextIndex =
                        (index - 1 + CATEGORY_TABS.length) %
                        CATEGORY_TABS.length;
                    } else if (event.key === "Home") {
                      nextIndex = 0;
                    } else if (event.key === "End") {
                      nextIndex = CATEGORY_TABS.length - 1;
                    } else {
                      return;
                    }
                    event.preventDefault();
                    categoryTabRefs.current[nextIndex]?.focus();
                  }}
                >
                  <span>{tab.label}</span>
                  {count !== null && (
                    <span className="news-tab-count">({count})</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Hàng bộ lọc Chưa đọc / Đã lưu (1 nút duy nhất) + chuyển Thẻ / Bảng (>=1024px) */}
          <div className="news-toolbar">
            <div
              className="news-filter-chips"
              role="group"
              aria-label="Lọc theo trạng thái bài viết"
            >
              <button
                type="button"
                aria-pressed={onlyUnread}
                aria-controls="news-panel"
                className={`news-filter-chip ${onlyUnread ? "is-active" : ""}`}
                onClick={toggleUnread}
              >
                <EyeOff size={15} strokeWidth={2.4} aria-hidden="true" />
                <span>
                  Chưa đọc <strong>({unreadPosts.length})</strong>
                </span>
              </button>

              <button
                type="button"
                aria-pressed={onlySaved}
                aria-controls="news-panel"
                className={`news-filter-chip ${onlySaved ? "is-active" : ""}`}
                onClick={toggleSaved}
              >
                <Bookmark size={15} strokeWidth={2.4} aria-hidden="true" />
                <span>
                  Đã lưu <strong>({savedPosts.length})</strong>
                </span>
              </button>
            </div>

            <div
              className="news-view-switch"
              role="group"
              aria-label="Chế độ hiển thị danh sách"
            >
              <button
                type="button"
                aria-pressed={viewMode === "card"}
                className={`news-view-btn ${viewMode === "card" ? "is-active" : ""}`}
                onClick={() => handleChangeView("card")}
              >
                <LayoutGrid size={15} strokeWidth={2.4} aria-hidden="true" />
                <span>Thẻ</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "table"}
                className={`news-view-btn ${viewMode === "table" ? "is-active" : ""}`}
                onClick={() => handleChangeView("table")}
              >
                <TableProperties size={15} strokeWidth={2.4} aria-hidden="true" />
                <span>Bảng</span>
              </button>
            </div>
          </div>

          {/* Khu vực nội dung chính (Tabpanel) */}
          <div
            id="news-panel"
            role="tabpanel"
            aria-labelledby={`news-tab-${category}`}
            tabIndex={0}
            className="news-tabpanel"
          >
            {actionError && (
              <div role="alert" className="news-alert">
                {actionError}
              </div>
            )}

            {isLoading ? (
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
            ) : isEmpty ? (
              <EmptyState
                title="Chưa có tin tức phù hợp"
                description="Thử thay đổi từ khóa tìm kiếm hoặc đặt lại bộ lọc danh mục để xem tất cả thông báo."
                actionLabel="Đặt lại bộ lọc"
                onAction={resetFilters}
              />
            ) : (
              <div className="news-workspace">
                {/* Cột trái: Dải Ghim + Nhóm thời gian (Thẻ hoặc Bảng) + Phân trang */}
                <div className="news-main-col">
                  {pinnedPosts.length > 0 && (
                    <section
                      className="news-pinned-box"
                      aria-label="Tin tức được ghim"
                    >
                      <div className="news-pinned-head">
                        <span className="news-pinned-label">
                          <Pin size={13} strokeWidth={2.6} aria-hidden="true" />
                          GHIM
                        </span>
                        <span className="news-pinned-count">
                          {pinnedPosts.length} tin nổi bật
                        </span>
                      </div>

                      <div className="news-pinned-list">
                        {pinnedPosts.map((post) => {
                          const dateText = new Date(
                            post.publishedAt,
                          ).toLocaleDateString("vi-VN", {
                            day: "2-digit",
                            month: "2-digit",
                          });
                          return (
                            <article
                              key={post.id}
                              className={`news-pinned-row ${post.isRead ? "is-read" : ""} ${selectedPostId === post.id ? "is-selected" : ""}`}
                            >
                              <div className="news-pinned-info">
                                <div className="news-pinned-badges">
                                  <NewsReadMark
                                    postId={post.id}
                                    isRead={post.isRead}
                                  />
                                  <span
                                    className="news-chip news-chip--category"
                                    data-category={post.category}
                                  >
                                    {NEWS_CATEGORY_LABELS[post.category]}
                                  </span>
                                  {post.isNew && (
                                    <span className="news-chip news-chip--new">
                                      Mới
                                    </span>
                                  )}
                                  <span className="news-pinned-meta">
                                    {post.sourceName} · {dateText}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  className="dash-news-title-btn news-pinned-title"
                                  onClick={() => handleOpenDetail(post)}
                                >
                                  {post.title}
                                </button>
                              </div>

                              <div className="news-pinned-acts">
                                <button
                                  type="button"
                                  aria-pressed={post.isSaved}
                                  aria-label={
                                    post.isSaved ? "Bỏ lưu tin" : "Lưu tin"
                                  }
                                  className={`news-mini-btn ${post.isSaved ? "is-active" : ""}`}
                                  onClick={() => handleToggleSaved(post.id)}
                                >
                                  <Bookmark
                                    size={14}
                                    fill={post.isSaved ? "currentColor" : "none"}
                                  />
                                </button>
                                <button
                                  type="button"
                                  aria-pressed={post.isRead}
                                  aria-label={
                                    post.isRead
                                      ? "Đánh dấu chưa đọc"
                                      : "Đánh dấu đã đọc"
                                  }
                                  className={`news-mini-btn ${post.isRead ? "is-active" : ""}`}
                                  onClick={() => handleToggleRead(post.id)}
                                >
                                  <CheckCircle2 size={14} />
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {unpinnedPosts.length > 0 && (
                    <div id="news-post-list" ref={listWrapRef} className="news-list-wrap" tabIndex={-1} role="region" aria-label="Danh sách tin tức">
                      {effectiveView === "table" ? (
                        <NewsTable
                          groups={timeGroups}
                          selectedPostId={selectedPostId}
                          onViewDetail={handleOpenDetail}
                          onToggleRead={handleToggleRead}
                          onToggleSaved={handleToggleSaved}
                        />
                      ) : (
                        <div className="news-groups">
                          {timeGroups.map((group) => (
                            <section
                              key={group.key}
                              className="news-group"
                              aria-label={group.label}
                            >
                              <div className="news-group-head">
                                <h2>{group.label}</h2>
                                <span className="news-group-line" aria-hidden="true" />
                                <span className="news-group-count">
                                  {group.posts.length}
                                </span>
                              </div>

                              <div className="news-card-list">
                                {group.posts.map((post) => (
                                  <NewsCard
                                    key={post.id}
                                    post={post}
                                    isSelected={selectedPostId === post.id}
                                    onToggleRead={handleToggleRead}
                                    onToggleSaved={handleToggleSaved}
                                    onViewDetail={handleOpenDetail}
                                  />
                                ))}
                              </div>
                            </section>
                          ))}
                        </div>
                      )}

                      <div className="news-pagination">
                        <Pagination page={page} totalPages={totalPages} onChange={handlePageChange} label="Phân trang tin tức" />
                        <p className="news-pagination-status" role="status">
                          Tin {(page - 1) * 10 + 1}–{Math.min(page * 10, unpinnedPosts.length)} / {unpinnedPosts.length}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Cột phải (chỉ máy tính >=1280px): Chi tiết sticky hoặc Panel Đã lưu */}
                {isDesktopSplit && (
                  <aside
                    className="news-side-col"
                    aria-label={
                      selectedPostId ? "Chi tiết bài viết" : "Bài viết đã lưu"
                    }
                  >
                    {selectedPostId ? (
                      <NewsDetailPanel
                        postId={selectedPostId}
                        preview={activePreview}
                        onClose={handleCloseDetail}
                        isRead={loading ? undefined : readIds.has(selectedPostId)}
                        onToggleRead={handleToggleRead}
                        isSaved={
                          loading ? undefined : savedIds.has(selectedPostId)
                        }
                        onToggleSaved={handleToggleSaved}
                        headerExtra={
                          <button
                            type="button"
                            className="news-saved-collapse-chip"
                            onClick={handleCloseDetail}
                            title="Quay lại danh sách bài đã lưu"
                          >
                            <Bookmark size={12} aria-hidden="true" />
                            <span>Đã lưu ({savedPosts.length})</span>
                          </button>
                        }
                      />
                    ) : (
                      <section className="news-saved-panel">
                        <div className="news-saved-head">
                          <h2 className="news-saved-title">
                            <Bookmark size={16} strokeWidth={2.5} aria-hidden="true" />
                            Đã lưu
                          </h2>
                          <span className="news-saved-badge">
                            {savedPosts.length}
                          </span>
                        </div>

                        {savedPosts.length === 0 ? (
                          <p className="news-panel-note">
                            Chưa có bài viết nào được lưu. Bấm &ldquo;Lưu&rdquo;
                            trên bất kỳ bản tin nào để giữ lại tra cứu nhanh.
                          </p>
                        ) : (
                          <div className="news-saved-list">
                            {savedPosts.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                className="news-saved-item"
                                onClick={() => handleOpenDetail(item)}
                              >
                                <span className="news-saved-item-top">
                                  <NewsReadMark
                                    postId={item.id}
                                    isRead={item.isRead}
                                  />
                                  <span
                                    className="news-chip news-chip--category"
                                    data-category={item.category}
                                  >
                                    {NEWS_CATEGORY_LABELS[item.category]}
                                  </span>
                                </span>
                                <strong>{item.title}</strong>
                                <span className="news-saved-meta">
                                  {item.sourceName} ·{" "}
                                  {new Date(item.publishedAt).toLocaleDateString(
                                    "vi-VN",
                                    { day: "2-digit", month: "2-digit" },
                                  )}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </section>
                    )}
                  </aside>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      <ScrollTopButton />

      {/* Dưới 1280px (tablet & điện thoại): dùng NewsDetailModal (toàn màn hình trên điện thoại) */}
      {!isDesktopSplit && (
        <NewsDetailModal
          postId={selectedPostId}
          preview={activePreview}
          onClose={handleCloseDetail}
          isRead={
            loading
              ? undefined
              : selectedPostId
                ? readIds.has(selectedPostId)
                : false
          }
          onToggleRead={handleToggleRead}
          isSaved={
            loading
              ? undefined
              : selectedPostId
                ? savedIds.has(selectedPostId)
                : false
          }
          onToggleSaved={handleToggleSaved}
        />
      )}
    </div>
  );
}
