"use client";

import { useCallback, useState, type FormEvent } from "react";
import { Newspaper, Plus, Search } from "lucide-react";
import AdminNewsTable from "@/components/admin/AdminNewsTable";
import AdminNewsSourceConfig from "@/components/admin/AdminNewsSourceConfig";
import AdminPageHead from "@/components/admin/AdminPageHead";
import AdminConfirm, { useDialogFocus } from "@/components/admin/AdminConfirm";
import BottomSheet from "@/components/ui/BottomSheet";
import KmaSelect from "@/components/ui/KmaSelect";
import KmaSegmentedTabs from "@/components/ui/KmaSegmentedTabs";
import {
  DataSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/ui/DataStates";
import { useDemoState } from "@/components/ui/useDemoState";
import QuerySync from "@/components/admin/QuerySync";
import { NEWS_CATEGORY_LABELS, type NewsCategory } from "@/lib/mock/dashboard";
import {
  MOCK_ADMIN_NEWS_RESPONSE,
  MOCK_NEWS_SOURCES_RESPONSE,
  type AdminNewsItem,
  type NewsSourceConfig,
} from "@/lib/mock/admin";

/**
 * Trang Tin tức (/admin/news): tab Bài viết (soạn/sửa/xóa, ẩn/ghim mô phỏng) và tab Nguồn tin.
 * Mở thẳng bộ lọc qua ?tab=sources hoặc ?status=hidden; trạng thái dữ liệu qua ?demo=.
 */

type NewsTab = "posts" | "sources";
type StatusFilter = "all" | "visible" | "hidden" | "pinned";

const CATEGORY_OPTIONS = (Object.keys(NEWS_CATEGORY_LABELS) as NewsCategory[]).map((value) => ({
  value,
  label: NEWS_CATEGORY_LABELS[value],
}));

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Mọi trạng thái" },
  { value: "visible", label: "Đang hiện" },
  { value: "hidden", label: "Đang ẩn" },
  { value: "pinned", label: "Đã ghim" },
];

export default function AdminNewsPage() {
  const { demoMode, retryDemo } = useDemoState();
  const [tab, setTab] = useState<NewsTab>("posts");
  const [newsList, setNewsList] = useState<AdminNewsItem[]>(MOCK_ADMIN_NEWS_RESPONSE.data);
  const [sources, setSources] = useState<NewsSourceConfig[]>(MOCK_NEWS_SOURCES_RESPONSE.data);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | NewsCategory>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  // "new" = soạn bài mới; một bài = đang sửa bài đó
  const [editing, setEditing] = useState<AdminNewsItem | "new" | null>(null);
  const [deleting, setDeleting] = useState<AdminNewsItem | null>(null);
  const [isCrawling, setIsCrawling] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Liên kết có query mở đúng tab/bộ lọc; bỏ query thì về mặc định
  const applyQuery = useCallback((params: URLSearchParams) => {
    setTab(params.get("tab") === "sources" ? "sources" : "posts");
    const s = params.get("status");
    setStatus(s === "visible" || s === "hidden" || s === "pinned" ? s : "all");
  }, []);

  function showNotice(text: string) {
    setNotice(text);
    window.setTimeout(() => setNotice(null), 3200);
  }

  function updateItem(id: string, patch: (item: AdminNewsItem) => Partial<AdminNewsItem>) {
    setNewsList((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch(item) } : item)));
  }

  function handleSaveNews(draft: Pick<AdminNewsItem, "title" | "summary" | "content" | "category" | "imageUrl">) {
    if (editing && editing !== "new") {
      updateItem(editing.id, () => draft);
      showNotice(`Đã cập nhật bản mẫu: sửa bài "${draft.title}".`);
    } else {
      setNewsList((prev) => [
        {
          ...draft,
          id: `anews_${Date.now()}`,
          sourceName: "Quản trị viên",
          sourceUrl: "",
          fetchedAt: new Date().toISOString(),
          isVisible: true,
          isPinned: false,
        },
        ...prev,
      ]);
      showNotice(`Đã cập nhật bản mẫu: thêm bài "${draft.title}".`);
      if (demoMode === "empty") retryDemo();
    }
    setEditing(null);
  }

  function handleDeleteNews() {
    if (!deleting) return;
    setNewsList((prev) => prev.filter((item) => item.id !== deleting.id));
    showNotice(`Đã cập nhật bản mẫu: xóa bài "${deleting.title}".`);
    setDeleting(null);
  }

  function handleToggleSource(id: string) {
    setSources((prev) => prev.map((src) => (src.id === id ? { ...src, enabled: !src.enabled } : src)));
  }

  function handleUpdateInterval(id: string, intervalMinutes: number) {
    setSources((prev) => prev.map((src) => (src.id === id ? { ...src, intervalMinutes } : src)));
    showNotice("Đã cập nhật bản mẫu: chu kỳ kéo tin.");
  }

  function handleAddSource(name: string, url: string, intervalMinutes: number) {
    setSources((prev) => [
      ...prev,
      { id: `src_${Date.now()}`, name, url, intervalMinutes, enabled: true, lastSyncedAt: new Date().toISOString() },
    ]);
    showNotice(`Đã cập nhật bản mẫu: thêm nguồn "${name}".`);
  }

  function handleTriggerCrawl() {
    setIsCrawling(true);
    window.setTimeout(() => {
      setIsCrawling(false);
      showNotice("Đã mô phỏng Kéo tin ngay (chưa có bộ kéo tin ở backend).");
    }, 800);
  }

  const keyword = query.trim().toLowerCase();
  const filtered = newsList.filter((item) => {
    if (category !== "all" && item.category !== category) return false;
    if (status === "visible" && !item.isVisible) return false;
    if (status === "hidden" && item.isVisible) return false;
    if (status === "pinned" && !item.isPinned) return false;
    return !keyword || `${item.title} ${item.summary}`.toLowerCase().includes(keyword);
  });

  return (
    <div className="admin-stack">
      <QuerySync apply={applyQuery} />
      <AdminPageHead icon={Newspaper} title="Tin tức" desc="Soạn, sửa, ẩn hoặc ghim bài viết cho trang tin của sinh viên.">
        {tab === "posts" && (
          <button type="button" className="admin-btn admin-btn--primary" onClick={() => setEditing("new")}>
            <Plus size={16} aria-hidden="true" />
            Soạn tin
          </button>
        )}
      </AdminPageHead>

      <KmaSegmentedTabs
        ariaLabel="Mục tin tức"
        value={tab}
        onChange={setTab}
        options={[
          { value: "posts", label: "Bài viết" },
          { value: "sources", label: "Nguồn tin" },
        ]}
      />

      {notice && (
        <div className="admin-toast" role="status">
          {notice}
        </div>
      )}

      {demoMode === "loading" ? (
        <DataSkeleton variant="table" count={5} />
      ) : demoMode === "error" ? (
        <ErrorState
          title="Không thể tải danh sách tin tức"
          message="Chưa lấy được dữ liệu bài viết. Vui lòng thử lại."
          onRetry={retryDemo}
        />
      ) : demoMode === "empty" ? (
        <EmptyState
          title="Chưa có bài viết nào"
          description="Bấm Soạn tin để thêm bài đầu tiên, hoặc tải lại dữ liệu mẫu."
          actionLabel="Tải lại dữ liệu mẫu"
          onAction={retryDemo}
        />
      ) : tab === "posts" ? (
        <>
          <div className="admin-filters">
            <div className="admin-search-wrap">
              <Search size={16} className="admin-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="admin-input admin-search-input"
                placeholder="Tìm theo tiêu đề hoặc tóm tắt..."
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
              {filtered.length} / {newsList.length} bài
            </span>
          </div>

          <AdminNewsTable
            items={filtered}
            onToggleVisible={(id) => updateItem(id, (item) => ({ isVisible: !item.isVisible }))}
            onTogglePinned={(id) => updateItem(id, (item) => ({ isPinned: !item.isPinned }))}
            onEdit={setEditing}
            onDelete={setDeleting}
          />
        </>
      ) : (
        <AdminNewsSourceConfig
          sources={sources}
          onToggleSource={handleToggleSource}
          onUpdateInterval={handleUpdateInterval}
          onAddSource={handleAddSource}
          onTriggerCrawl={handleTriggerCrawl}
          isCrawling={isCrawling}
        />
      )}

      <BottomSheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "Soạn tin mới" : "Sửa bài viết"}
      >
        {editing !== null && (
          <NewsEditor
            initial={editing === "new" ? null : editing}
            onSave={handleSaveNews}
            onCancel={() => setEditing(null)}
          />
        )}
      </BottomSheet>

      <AdminConfirm
        open={deleting !== null}
        title="Xóa bài viết?"
        message={<p>Bài &quot;{deleting?.title}&quot; sẽ bị xóa khỏi danh sách mẫu.</p>}
        confirmLabel="Xóa bài"
        onConfirm={handleDeleteNews}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}

type NewsDraft = Pick<AdminNewsItem, "title" | "summary" | "content" | "category" | "imageUrl">;

/** Form soạn/sửa bài, các trường trùng bảng news (title, summary, content, category, image_url). */
function NewsEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: AdminNewsItem | null;
  onSave: (draft: NewsDraft) => void;
  onCancel: () => void;
}) {
  const [category, setCategory] = useState<NewsCategory>(initial?.category ?? "thong-bao");
  const formRef = useDialogFocus<HTMLFormElement>();

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const text = (key: string) => String(data.get(key) ?? "").trim();
    if (!text("title") || !text("content")) return;
    onSave({
      title: text("title"),
      summary: text("summary"),
      content: text("content"),
      imageUrl: text("imageUrl"),
      category,
    });
  }

  return (
    <form ref={formRef} className="admin-dialog-form admin-dialog-form--wide" onSubmit={handleSubmit}>
      <label className="admin-field">
        <span className="admin-label">Tiêu đề *</span>
        <input name="title" className="admin-input" required defaultValue={initial?.title} />
      </label>
      <label className="admin-field">
        <span className="admin-label">Tóm tắt</span>
        <textarea name="summary" rows={2} className="admin-textarea" defaultValue={initial?.summary} />
      </label>
      <label className="admin-field">
        <span className="admin-label">Nội dung *</span>
        <textarea name="content" rows={5} className="admin-textarea" required defaultValue={initial?.content} />
      </label>
      <div className="admin-form-grid">
        <div className="admin-field">
          <span className="admin-label">Loại tin</span>
          <KmaSelect ariaLabel="Loại tin" value={category} onChange={setCategory} options={CATEGORY_OPTIONS} />
        </div>
        <label className="admin-field">
          <span className="admin-label">Ảnh (image_url)</span>
          <input
            name="imageUrl"
            type="url"
            className="admin-input"
            placeholder="https://..."
            defaultValue={initial?.imageUrl}
          />
        </label>
      </div>
      <div className="admin-dialog-actions">
        <button type="button" className="admin-btn" onClick={onCancel}>
          Hủy
        </button>
        <button type="submit" className="admin-btn admin-btn--primary">
          {initial ? "Lưu thay đổi" : "Thêm bài"}
        </button>
      </div>
    </form>
  );
}
