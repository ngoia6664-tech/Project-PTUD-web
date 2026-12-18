"use client";

import { useEffect, useRef, useState } from "react";
import { CircleCheck } from "lucide-react";
import LibraryCard from "@/components/dashboard/LibraryCard";
import LibraryHero from "@/components/dashboard/LibraryHero";
import LibrarySuggest from "@/components/dashboard/LibrarySuggest";
import BottomSheet from "@/components/ui/BottomSheet";
import { DataSkeleton, EmptyState, ErrorState } from "@/components/ui/DataStates";
import KmaSelect from "@/components/ui/KmaSelect";
import LoadMore, { usePagedSlice } from "@/components/ui/LoadMore";
import {
  DOCUMENT_CATEGORIES, deleteLibraryDocument, getLibraryDocuments, saveLibraryDocument,
  submitLibraryDocument, validateDocument,
  type DocumentCategory, type DocumentInput, type LibraryDocument, type LibraryView,
} from "@/lib/libraryApi";
import "@/components/dashboard/library-pixel.css";

const VIEW_LABELS = { all: "Tất cả tài liệu", saved: "Đã lưu", mine: "Tài liệu của tôi" };
const EMPTY_FORM: DocumentInput = { title: "", description: "", url: "", category: "it" };
const CATEGORY_OPTIONS = Object.entries(DOCUMENT_CATEGORIES).map(([value, label]) => ({
  value: value as DocumentCategory, label,
}));
const FILTER_OPTIONS = [{ value: "all", label: "Tất cả danh mục" }, ...CATEGORY_OPTIONS];
const SORT_OPTIONS = [{ value: "newest", label: "Mới nhất" }, { value: "title", label: "Tiêu đề A–Z" }];

interface ListState {
  documents: LibraryDocument[];
  error: string | null;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Không thể thực hiện yêu cầu. Vui lòng thử lại.";
}

export default function DashboardLibraryPage() {
  const [lists, setLists] = useState<Record<LibraryView, ListState>>({
    all: { documents: [], error: null }, saved: { documents: [], error: null }, mine: { documents: [], error: null },
  });
  const [reloadTick, setReloadTick] = useState(0);
  const [loadedTick, setLoadedTick] = useState<number | null>(null);
  const [view, setView] = useState<LibraryView>("all");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [showContribute, setShowContribute] = useState(false);
  const [form, setForm] = useState<DocumentInput>(EMPTY_FORM);
  const [editing, setEditing] = useState<LibraryDocument | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<{ message: string; retry: () => void } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const mutationLock = useRef(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const loading = loadedTick !== reloadTick;

  useEffect(() => {
    const controller = new AbortController();
    const views: LibraryView[] = ["all", "saved", "mine"];
    // Từng khối giữ lỗi riêng để một route lỗi không che các danh sách còn lại.
    Promise.allSettled(views.map((item) => getLibraryDocuments(item, controller.signal))).then((results) => {
      if (controller.signal.aborted) return;
      const next = {} as Record<LibraryView, ListState>;
      results.forEach((result, index) => {
        next[views[index]] = result.status === "fulfilled"
          ? { documents: result.value, error: null }
          : { documents: [], error: errorMessage(result.reason) };
      });
      setLists(next);
      setLoadedTick(reloadTick);
    });
    return () => controller.abort();
  }, [reloadTick]);

  const savedIds = new Set(lists.saved.documents.map((doc) => doc.id));
  const keyword = query.trim().toLocaleLowerCase("vi");
  const filtered = lists[view].documents.filter((doc) =>
    (category === "all" || doc.category === category) &&
    `${doc.title} ${doc.description} ${DOCUMENT_CATEGORIES[doc.category]}`.toLocaleLowerCase("vi").includes(keyword),
  ).sort((a, b) => sortBy === "title" ? a.title.localeCompare(b.title, "vi") : b.id - a.id);
  const { visibleItems, remaining, loadMore } = usePagedSlice(filtered, 8, JSON.stringify([view, query, category, sortBy]));

  function reload() { setReloadTick((value) => value + 1); }

  async function handleSave(doc: LibraryDocument) {
    if (mutationLock.current || loading || lists.saved.error) return;
    mutationLock.current = true;
    setBusyId(doc.id);
    setActionError(null);
    const save = !savedIds.has(doc.id);
    try {
      await saveLibraryDocument(doc.id, save);
      setLists((previous) => ({ ...previous, saved: {
        error: null,
        documents: save ? [doc, ...previous.saved.documents] : previous.saved.documents.filter((item) => item.id !== doc.id),
      } }));
      setNotice(save ? "Đã lưu tài liệu." : "Đã bỏ lưu tài liệu.");
    } catch (error) {
      setActionError({ message: errorMessage(error), retry: () => { void handleSave(doc); } });
    } finally {
      mutationLock.current = false;
      setBusyId(null);
    }
  }

  function openEdit(doc: LibraryDocument) {
    setEditing(doc);
    setForm({ title: doc.title, description: doc.description, url: doc.url ?? "", category: doc.category });
    setFormError(null);
    setShowContribute(true);
    window.requestAnimationFrame(() => titleRef.current?.focus());
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (mutationLock.current) return;
    const input = { ...form, description: form.description?.trim() || undefined };
    const validationError = validateDocument(input);
    if (validationError) { setFormError(validationError); return; }
    // Backend không cập nhật mô tả rỗng; báo rõ thay vì giả vờ đã xóa mô tả.
    if (editing?.description && !input.description) {
      setFormError("API hiện chưa hỗ trợ xóa mô tả đã có. Vui lòng giữ hoặc nhập mô tả mới.");
      return;
    }
    mutationLock.current = true;
    setSubmitting(true);
    setFormError(null);
    try {
      await submitLibraryDocument(input, editing?.id);
      setNotice("Đã gửi, chờ admin duyệt.");
      setEditing(null);
      setForm(EMPTY_FORM);
      setShowContribute(false);
      setView("mine");
      setQuery("");
      setCategory("all");
      reload();
    } catch (error) {
      setFormError(errorMessage(error));
    } finally {
      mutationLock.current = false;
      setSubmitting(false);
    }
  }

  async function handleDelete(doc: LibraryDocument) {
    if (mutationLock.current || !window.confirm(`Xóa tài liệu “${doc.title}”? Thao tác này không thể hoàn tác.`)) return;
    mutationLock.current = true;
    setBusyId(doc.id);
    setActionError(null);
    try {
      await deleteLibraryDocument(doc.id);
      setNotice("Đã xóa tài liệu.");
      reload();
    } catch (error) {
      setActionError({ message: errorMessage(error), retry: () => { void handleDelete(doc); } });
    } finally {
      mutationLock.current = false;
      setBusyId(null);
    }
  }

  return (
    <main className="dash-main pg-library library-page">
      <LibraryHero query={query} onQueryChange={setQuery} showContribute={showContribute} onContribute={() => {
        if (submitting) return;
        setShowContribute(true);
        setEditing(null); setForm(EMPTY_FORM); setFormError(null);
      }}>
        <div className="dash-field">
          <label className="dash-label" htmlFor="library-category">Danh mục</label>
          <KmaSelect id="library-category" ariaLabel="Danh mục" value={category} onChange={setCategory} options={FILTER_OPTIONS} />
        </div>
        <div className="dash-field">
          <label className="dash-label" htmlFor="library-sort">Sắp xếp</label>
          <KmaSelect id="library-sort" ariaLabel="Sắp xếp" value={sortBy} onChange={setSortBy} options={SORT_OPTIONS} />
        </div>
      </LibraryHero>
      {notice && <p className="library-notice" role="status"><CircleCheck size={18} aria-hidden="true" />{notice}</p>}
      {actionError && <ErrorState title="Thao tác chưa thành công" message={actionError.message} onRetry={actionError.retry} />}
      <BottomSheet open={showContribute} onClose={() => { if (!submitting) setShowContribute(false); }}
        title={editing ? "Sửa tài liệu và gửi duyệt lại" : "Đóng góp tài liệu"}>
        <form id="library-contribute" className="library-form" onSubmit={handleSubmit}>
          <p className="library-muted">Chia sẻ liên kết tài liệu http/https. Tài liệu sẽ chờ quản trị viên duyệt.</p>
          <label className="library-field">Tiêu đề *
            <input ref={titleRef} className="library-input" required maxLength={150} value={form.title} disabled={submitting}
              onChange={(event) => setForm({ ...form, title: event.target.value })} />
          </label>
          <label className="library-field">Liên kết tài liệu *
            <input className="library-input" type="url" required maxLength={2048} placeholder="https://..." value={form.url} disabled={submitting}
              onChange={(event) => setForm({ ...form, url: event.target.value })} />
          </label>
          <div className="library-field">
            <label htmlFor="library-form-category">Danh mục *</label>
            <KmaSelect<DocumentCategory> id="library-form-category" ariaLabel="Danh mục" required disabled={submitting}
              value={form.category} options={CATEGORY_OPTIONS} onChange={(category) => setForm({ ...form, category })} />
          </div>
          <label className="library-field">Mô tả (tối đa 150 ký tự)
            <textarea className="library-input" maxLength={150} value={form.description} disabled={submitting}
              onChange={(event) => setForm({ ...form, description: event.target.value })} />
          </label>
          {formError && <ErrorState title="Chưa gửi được tài liệu" message={formError} onRetry={() => titleRef.current?.focus()} />}
          <div className="library-card-actions">
            <button className="library-button" type="button" disabled={submitting} onClick={() => setShowContribute(false)}>Hủy</button>
            <button className="library-button library-primary lv1" type="submit" disabled={submitting || busyId !== null}>
              {submitting ? "Đang gửi..." : "Gửi chờ duyệt"}
            </button>
          </div>
        </form>
      </BottomSheet>
      <nav className="library-tabs" aria-label="Kho tài liệu">
        {(Object.entries(VIEW_LABELS) as [LibraryView, string][]).map(([value, label]) => (
          <button key={value} type="button" className={`library-button${view === value ? " is-selected" : ""}`}
            aria-current={view === value ? "page" : undefined} onClick={() => setView(value)}>{label}</button>
        ))}
      </nav>
      {lists.saved.error && view !== "saved" && <ErrorState title="Chưa tải được trạng thái đã lưu" message={lists.saved.error} onRetry={reload} />}
      {!loading && !lists.all.error && view === "all" && <LibrarySuggest documents={lists.all.documents} />}
      <section id="library-documents" aria-labelledby="library-results-title" aria-busy={loading}>
        <h2 className="library-section-title" id="library-results-title">{VIEW_LABELS[view]}{!loading && !lists[view].error && ` (${filtered.length})`}</h2>
        {loading ? <DataSkeleton variant="cards" count={4} /> : lists[view].error ? (
          <ErrorState title={`Không thể tải ${VIEW_LABELS[view].toLocaleLowerCase("vi")}`} message={lists[view].error ?? undefined} onRetry={reload} />
        ) : filtered.length === 0 ? (
          <EmptyState title="Chưa có tài liệu phù hợp" description="Thử đổi từ khóa, danh mục hoặc chọn kho tài liệu khác."
            actionLabel="Đặt lại bộ lọc" onAction={() => { setQuery(""); setCategory("all"); }} />
        ) : <>
          <div className="library-grid" id="library-document-list">
            {visibleItems.map((doc) => <LibraryCard key={doc.id} doc={doc} saved={savedIds.has(doc.id)}
              saveDisabled={lists.saved.error !== null} busy={busyId !== null || submitting} own={view === "mine"}
              onSave={handleSave} onEdit={openEdit} onDelete={handleDelete} />)}
          </div>
          <LoadMore remaining={remaining} onClick={loadMore} controls="library-document-list" />
        </>}
      </section>
    </main>
  );
}
