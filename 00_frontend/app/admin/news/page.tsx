"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Newspaper, Search } from "lucide-react";
import AdminNewsTable from "@/components/admin/AdminNewsTable";
import AdminNewsSourceConfig from "@/components/admin/AdminNewsSourceConfig";
import AdminPageHead from "@/components/admin/AdminPageHead";
import AdminConfirm, { useDialogFocus } from "@/components/admin/AdminConfirm";
import BottomSheet from "@/components/ui/BottomSheet";
import KmaSelect from "@/components/ui/KmaSelect";
import KmaSegmentedTabs from "@/components/ui/KmaSegmentedTabs";
import { DataSkeleton, EmptyState, ErrorState } from "@/components/ui/DataStates";
import QuerySync from "@/components/admin/QuerySync";
import Pagination, { usePagination } from "@/components/ui/Pagination";
import { NEWS_CATEGORY_LABELS } from "@/lib/mock/dashboard";
import {
  getAdminNews, getAdminNewsDetail, updateAdminNews, deleteAdminNews, setAdminNewsVisibility,
  type AdminNews, type AdminNewsDetail, type AdminNewsUpdate,
} from "@/lib/adminApi";

type NewsTab = "posts" | "sources";

const CATEGORY_OPTIONS = (Object.keys(NEWS_CATEGORY_LABELS) as AdminNews["category"][]).map((value) => ({
  value,
  label: NEWS_CATEGORY_LABELS[value],
}));

export default function AdminNewsPage() {
  const [tab, setTab] = useState<NewsTab>("posts");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | AdminNews["category"]>("all");
  const [reloadTick, setReloadTick] = useState(0);
  const [fetchState, setFetchState] = useState<{
    key: number | null;
    news: AdminNews[];
    error: string | null;
  }>({ key: null, news: [], error: null });
  const [busyIds, setBusyIds] = useState<Set<number>>(() => new Set());
  const busyIdsRef = useRef(new Set<number>());
  const [notice, setNotice] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<AdminNews | null>(null);
  const [detail, setDetail] = useState<AdminNewsDetail | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminNews | null>(null);

  const applyQuery = useCallback((params: URLSearchParams) => {
    setTab(params.get("tab") === "sources" ? "sources" : "posts");
  }, []);

  // Thông báo tự tắt như trang Thư viện (để lâu hơn chút vì kết quả đồng bộ dài)
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);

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

  function markBusy(id: number, busy: boolean) {
    if (busy) busyIdsRef.current.add(id);
    else busyIdsRef.current.delete(id);
    setBusyIds(new Set(busyIdsRef.current));
  }

  async function openEdit(item: AdminNews) {
    if (busyIdsRef.current.has(item.id)) return;
    setEditTarget(item);
    setDetail(null);
    setEditError(null);
    setNotice(null);
    markBusy(item.id, true);
    try {
      setDetail(await getAdminNewsDetail(item.id));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Không thể tải nội dung tin.";
      setEditError(message);
      setNotice(message);
    } finally {
      markBusy(item.id, false);
    }
  }

  async function saveNews(payload: AdminNewsUpdate) {
    if (!editTarget || busyIdsRef.current.has(editTarget.id)) return;
    const id = editTarget.id;
    setEditError(null);
    setNotice(null);
    markBusy(id, true);
    try {
      const updated = await updateAdminNews(id, payload);
      setFetchState((prev) => ({
        ...prev,
        news: prev.news.map((news) => news.id === id
          ? { ...news, title: updated.title, category: updated.category, is_edited: true }
          : news),
      }));
      setEditTarget(null);
      setNotice("Đã sửa tin. Lần đồng bộ sau sẽ không ghi đè tin này.");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Không thể sửa tin.";
      setEditError(message);
      setNotice(message);
    } finally {
      markBusy(id, false);
    }
  }

  async function toggleVisible(item: AdminNews) {
    if (busyIdsRef.current.has(item.id)) return;
    const next = !item.is_visible;
    setNotice(null);
    markBusy(item.id, true);
    try {
      await setAdminNewsVisibility(item.id, next);
      setFetchState((prev) => ({
        ...prev,
        news: prev.news.map((n) => (n.id === item.id ? { ...n, is_visible: next } : n)),
      }));
      setNotice(next ? "Đã hiện lại tin cho sinh viên." : "Đã ẩn tin. Sinh viên không còn thấy tin này.");
    } catch (err: unknown) {
      setNotice(err instanceof Error ? err.message : "Không thể đổi trạng thái hiển thị.");
    } finally {
      markBusy(item.id, false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || busyIdsRef.current.has(deleteTarget.id)) return;
    const id = deleteTarget.id;
    setNotice(null);
    markBusy(id, true);
    try {
      await deleteAdminNews(id);
      setFetchState((prev) => ({ ...prev, news: prev.news.filter((news) => news.id !== id) }));
      setDeleteTarget(null);
      setNotice("Đã xóa tin. Tin sẽ không bị thêm lại khi đồng bộ.");
    } catch (err: unknown) {
      setDeleteTarget(null);
      setNotice(err instanceof Error ? err.message : "Không thể xóa tin.");
    } finally {
      markBusy(id, false);
    }
  }

  function resetFilters() {
    setQuery("");
    setCategory("all");
  }

  const keyword = query.trim().toLowerCase();
  const hasActiveFilter = category !== "all" || keyword !== "";
  const filtered = fetchState.news.filter((item) => {
    if (category !== "all" && item.category !== category) return false;
    return !keyword || item.title.toLowerCase().includes(keyword);
  });
  const { pageItems, page, totalPages, setPage } = usePagination(
    filtered,
    15,
    JSON.stringify([query, category]),
  );

  return (
    <div className="admin-stack">
      <QuerySync apply={applyQuery} />
      <AdminPageHead icon={Newspaper} title="Tin tức" desc="Tin lấy từ web trường. Sửa hoặc xóa tin; đồng bộ không ghi đè tin đã sửa và không thêm lại tin đã xóa." />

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
            <span className="admin-count" aria-live="polite">
              {isLoading ? "Đang tải..." : `${filtered.length} / ${fetchState.news.length} bài`}
            </span>
            {!isLoading && !fetchState.error && (
              <span className="admin-count" role="status">
                Tin {filtered.length === 0 ? 0 : (page - 1) * 15 + 1}–{Math.min(page * 15, filtered.length)} / {filtered.length}
              </span>
            )}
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
            <>
              <AdminNewsTable items={pageItems} busyIds={busyIds} onEdit={openEdit} onDelete={setDeleteTarget} onToggleVisible={toggleVisible} />
              <Pagination page={page} totalPages={totalPages} onChange={setPage} label="Phân trang tin tức quản trị" />
            </>
          )}
        </>
      )}

      {/* Giữ tiến trình đồng bộ và kết quả khi chuyển tab. */}
      <div hidden={tab !== "sources"}>
        <AdminNewsSourceConfig onNotice={setNotice} onSynced={reloadNews} />
      </div>

      <BottomSheet open={editTarget !== null} title="Sửa tin" onClose={() => {
        if (editTarget && !busyIdsRef.current.has(editTarget.id)) setEditTarget(null);
      }}>
        {editTarget && (
          <div className="admin-stack">
            {editError && <div className="admin-toast" role="alert">{editError}</div>}
            {detail ? (
              <NewsEditForm detail={detail} busy={busyIds.has(editTarget.id)} onSave={saveNews}
                onError={setEditError} onClose={() => setEditTarget(null)} />
            ) : busyIds.has(editTarget.id) ? (
              <p role="status">Đang tải nội dung tin...</p>
            ) : (
              <button type="button" className="admin-btn" onClick={() => openEdit(editTarget)}>Thử lại</button>
            )}
          </div>
        )}
      </BottomSheet>
      <AdminConfirm
        open={deleteTarget !== null}
        title="Xóa tin?"
        message={<>
          <p>Tin sẽ bị gỡ khỏi trang sinh viên và không bị thêm lại khi đồng bộ.</p>
          <p className="admin-subtext">{deleteTarget?.title}</p>
        </>}
        confirmLabel="Xóa tin"
        busy={deleteTarget !== null && busyIds.has(deleteTarget.id)}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function NewsEditForm({ detail, busy, onSave, onError, onClose }: {
  detail: AdminNewsDetail;
  busy: boolean;
  onSave: (payload: AdminNewsUpdate) => void;
  onError: (message: string) => void;
  onClose: () => void;
}) {
  const formRef = useDialogFocus<HTMLFormElement>();
  const [category, setCategory] = useState(detail.category);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const title = String(data.get("title") ?? "").trim();
    const summary = String(data.get("summary") ?? "");
    const content = String(data.get("content") ?? "").trim();
    if (!title || title.length > 300) return onError("Tiêu đề phải có từ 1 đến 300 ký tự.");
    if (summary.length > 1000) return onError("Tóm tắt không được quá 1000 ký tự.");
    if (!content || content.length > 20000) return onError("Nội dung phải có từ 1 đến 20000 ký tự.");
    if (!CATEGORY_OPTIONS.some((option) => option.value === category)) return onError("Loại tin không hợp lệ.");
    onSave({ title, summary: summary.trim() ? summary : null, content, category });
  }

  return (
    <form ref={formRef} className="admin-dialog-form admin-dialog-form--wide" onSubmit={handleSubmit} noValidate aria-busy={busy}>
      <p className="admin-subtext">Tin đã sửa sẽ không bị đồng bộ ghi đè.</p>
      <label className="admin-field">
        <span className="admin-label">Tiêu đề *</span>
        <input name="title" className="admin-input" defaultValue={detail.title} required maxLength={300} disabled={busy} />
      </label>
      <label className="admin-field">
        <span className="admin-label">Tóm tắt</span>
        <textarea name="summary" className="admin-textarea" defaultValue={detail.summary ?? ""} rows={3} maxLength={1000} disabled={busy} />
      </label>
      <label className="admin-field">
        <span className="admin-label">Nội dung *</span>
        <textarea name="content" className="admin-textarea" defaultValue={detail.content} rows={12} required maxLength={20000} disabled={busy} />
      </label>
      <div className="admin-field">
        <span className="admin-label">Loại tin *</span>
        <KmaSelect ariaLabel="Loại tin" value={category} onChange={setCategory} options={CATEGORY_OPTIONS} disabled={busy} />
      </div>
      <div className="admin-dialog-actions">
        <button type="button" className="admin-btn" disabled={busy} onClick={onClose}>Hủy</button>
        <button type="submit" className="admin-btn admin-btn--primary" disabled={busy}>
          {busy ? "Đang lưu..." : "Lưu thay đổi"}
        </button>
      </div>
    </form>
  );
}
