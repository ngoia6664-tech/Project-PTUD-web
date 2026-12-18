"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Newspaper, Search } from "lucide-react";
import AdminNewsTable from "@/components/admin/AdminNewsTable";
import AdminNewsSourceConfig from "@/components/admin/AdminNewsSourceConfig";
import AdminPageHead from "@/components/admin/AdminPageHead";
import KmaSelect from "@/components/ui/KmaSelect";
import KmaSegmentedTabs from "@/components/ui/KmaSegmentedTabs";
import { DataSkeleton, EmptyState, ErrorState } from "@/components/ui/DataStates";
import QuerySync from "@/components/admin/QuerySync";
import { NEWS_CATEGORY_LABELS } from "@/lib/mock/dashboard";
import { getAdminNews, setAdminNewsVisibility, type AdminNews } from "@/lib/adminApi";

type NewsTab = "posts" | "sources";
type StatusFilter = "all" | "visible" | "hidden";

const CATEGORY_OPTIONS = (Object.keys(NEWS_CATEGORY_LABELS) as AdminNews["category"][]).map((value) => ({
  value,
  label: NEWS_CATEGORY_LABELS[value],
}));

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Mọi trạng thái" },
  { value: "visible", label: "Đang hiện" },
  { value: "hidden", label: "Đang ẩn" },
];

export default function AdminNewsPage() {
  const [tab, setTab] = useState<NewsTab>("posts");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | AdminNews["category"]>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [reloadTick, setReloadTick] = useState(0);
  const [fetchState, setFetchState] = useState<{
    key: number | null;
    news: AdminNews[];
    error: string | null;
  }>({ key: null, news: [], error: null });
  const [busyIds, setBusyIds] = useState<Set<number>>(() => new Set());
  const busyIdsRef = useRef(new Set<number>());
  const [notice, setNotice] = useState<string | null>(null);

  const applyQuery = useCallback((params: URLSearchParams) => {
    setTab(params.get("tab") === "sources" ? "sources" : "posts");
    const s = params.get("status");
    setStatus(s === "visible" || s === "hidden" ? s : "all");
  }, []);

  const reloadNews = useCallback(() => setReloadTick((tick) => tick + 1), []);
  const isLoading = fetchState.key !== reloadTick;

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    getAdminNews(undefined, controller.signal)
      .then((news) => {
        if (active) setFetchState({ key: reloadTick, news, error: null });
      })
      .catch((err: unknown) => {
        if (!active) return;
        setFetchState({
          key: reloadTick,
          news: [],
          error: err instanceof Error ? err.message : "Không thể tải danh sách tin tức.",
        });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadTick]);

  async function toggleVisibility(item: AdminNews) {
    if (busyIdsRef.current.has(item.id)) return;
    busyIdsRef.current.add(item.id);
    setBusyIds(new Set(busyIdsRef.current));
    setNotice(null);
    try {
      const updated = await setAdminNewsVisibility(item.id, !item.is_visible);
      setFetchState((prev) => ({
        ...prev,
        news: prev.news.map((news) => news.id === updated.id ? { ...news, ...updated } : news),
      }));
    } catch (err: unknown) {
      setNotice(err instanceof Error ? err.message : "Không thể cập nhật trạng thái bài viết.");
    } finally {
      busyIdsRef.current.delete(item.id);
      setBusyIds(new Set(busyIdsRef.current));
    }
  }

  function resetFilters() {
    setQuery("");
    setCategory("all");
    setStatus("all");
  }

  const keyword = query.trim().toLowerCase();
  const hasActiveFilter = category !== "all" || status !== "all" || keyword !== "";
  const filtered = fetchState.news.filter((item) => {
    if (category !== "all" && item.category !== category) return false;
    if (status === "visible" && !item.is_visible) return false;
    if (status === "hidden" && item.is_visible) return false;
    return !keyword || item.title.toLowerCase().includes(keyword);
  });

  return (
    <div className="admin-stack">
      <QuerySync apply={applyQuery} />
      <AdminPageHead icon={Newspaper} title="Tin tức" desc="Tra cứu, ẩn hoặc hiện bài viết và đồng bộ tin từ các nguồn của Học viện." />

      <KmaSegmentedTabs
        ariaLabel="Mục tin tức"
        value={tab}
        onChange={setTab}
        options={[
          { value: "posts", label: "Bài viết" },
          { value: "sources", label: "Nguồn tin" },
        ]}
      />

      {notice && <div className="admin-toast" role="alert">{notice}</div>}

      {tab === "posts" && (
        <>
          <div className="admin-filters">
            <div className="admin-search-wrap">
              <Search size={16} className="admin-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="admin-input admin-search-input"
                placeholder="Tìm theo tiêu đề..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Tìm bài viết"
              />
            </div>
            <KmaSelect
              ariaLabel="Lọc theo loại tin"
              value={category}
              onChange={setCategory}
              options={[{ value: "all", label: "Mọi loại" }, ...CATEGORY_OPTIONS]}
            />
            <KmaSelect ariaLabel="Lọc theo trạng thái" value={status} onChange={setStatus} options={STATUS_OPTIONS} />
            <span className="admin-count" aria-live="polite">
              {isLoading ? "Đang tải..." : `${filtered.length} / ${fetchState.news.length} bài`}
            </span>
          </div>

          {isLoading ? (
            <DataSkeleton variant="table" count={5} />
          ) : fetchState.error ? (
            <ErrorState title="Không thể tải danh sách tin tức" message={fetchState.error} onRetry={reloadNews} />
          ) : filtered.length === 0 ? (
            <EmptyState
              title={hasActiveFilter ? "Không tìm thấy bài viết phù hợp" : "Chưa có bài viết nào"}
              description={hasActiveFilter ? "Thử đổi bộ lọc hoặc từ khóa tìm kiếm." : "Đồng bộ trong tab Nguồn tin để tải tin mới."}
              actionLabel={hasActiveFilter ? "Xóa bộ lọc" : "Tải lại danh sách"}
              onAction={hasActiveFilter ? resetFilters : reloadNews}
            />
          ) : (
            <AdminNewsTable items={filtered} busyIds={busyIds} onToggleVisible={toggleVisibility} />
          )}
        </>
      )}

      {/* Giữ tiến trình đồng bộ và kết quả khi chuyển tab. */}
      <div hidden={tab !== "sources"}>
        <AdminNewsSourceConfig onSynced={reloadNews} />
      </div>
    </div>
  );
}
