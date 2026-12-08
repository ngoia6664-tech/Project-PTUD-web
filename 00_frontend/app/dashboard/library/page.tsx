"use client";

import { Fragment, useRef, useState, useSyncExternalStore } from "react";
import { Heart, Search, SlidersHorizontal, X } from "lucide-react";
import LibraryCard from "@/components/dashboard/LibraryCard";
import LibraryHero from "@/components/dashboard/LibraryHero";
import LibrarySuggest from "@/components/dashboard/LibrarySuggest";
import {
  DataSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/ui/DataStates";
import { useDemoState } from "@/components/ui/useDemoState";
import BottomSheet from "@/components/ui/BottomSheet";
import KmaSelect from "@/components/ui/KmaSelect";
import LoadMore, { usePagedSlice } from "@/components/ui/LoadMore";
import ScrollTopButton from "@/components/ui/ScrollTopButton";
import { MOCK_LIBRARY_RESPONSE, type DocumentItem } from "@/lib/mock/dashboard";
import "@/components/dashboard/library-pixel.css";
import "@/components/dashboard/library-mobile.css";

const PAGE_SIZE = 8;
// The old featured banner points to this AT1811 document (24.891 downloads).
const FEATURED_DOCUMENT_ID = "doc_001";

const MOBILE_VIEWPORT = "(max-width: 767px)";
function subscribeToMobileViewport(onChange: () => void) {
  const viewport = window.matchMedia(MOBILE_VIEWPORT);
  viewport.addEventListener("change", onChange);
  return () => viewport.removeEventListener("change", onChange);
}
const getMobileViewport = () => window.matchMedia(MOBILE_VIEWPORT).matches;
const getServerViewport = () => false;

export default function DashboardLibraryPage() {
  const { demoMode, retryDemo } = useDemoState();
  const [docs, setDocs] = useState<DocumentItem[]>(MOCK_LIBRARY_RESPONSE.data);
  const [query, setQuery] = useState("");
  const [selectedCourse, setSelectedCourse] = useState("all");
  const [selectedType, setSelectedType] = useState("all");
  const [sortBy, setSortBy] = useState<"downloads" | "newest">("downloads");
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [page, setPage] = useState(1);
  const [showContribute, setShowContribute] = useState(false);
  const [contribTitle, setContribTitle] = useState("");
  const [contribNotice, setContribNotice] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const isMobile = useSyncExternalStore(subscribeToMobileViewport, getMobileViewport, getServerViewport);
  const documentListRef = useRef<HTMLDivElement>(null);

  const courses = new Map<string, { code: string; name: string; count: number }>();
  for (const doc of docs) {
    const code = doc.courseCode || doc.courseName;
    const course = courses.get(code);
    if (course) course.count += 1;
    else courses.set(code, { code, name: doc.courseName || code, count: 1 });
  }
  const subjects = Array.from(courses.values()).sort(
    (a, b) => b.count - a.count || a.code.localeCompare(b.code, "vi"),
  );

  function selectCourse(code: string) {
    setSelectedCourse(code);
    setPage(1);
  }

  function handleQueryChange(value: string) {
    setQuery(value);
    setPage(1);
  }

  function handleToggleFavorite(id: string) {
    setDocs((prev) =>
      prev.map((d) => (d.id === id ? { ...d, isFavorite: !d.isFavorite } : d)),
    );
    if (onlyFavorites) setPage(1);
  }

  function handleSubmitContribute(e: React.FormEvent) {
    e.preventDefault();
    if (!contribTitle.trim()) return;
    setContribNotice(
      `Đã gửi tài liệu "${contribTitle.trim()}" vào hàng chờ duyệt của quản trị viên (giao diện mẫu).`,
    );
    setContribTitle("");
    setShowContribute(false);
    window.setTimeout(() => setContribNotice(null), 3500);
  }

  const keyword = query.trim().toLowerCase();
  const filteredDocs = docs
    .filter((doc) => {
      if (
        selectedCourse !== "all" &&
        (doc.courseCode || doc.courseName) !== selectedCourse
      ) {
        return false;
      }
      if (selectedType !== "all" && doc.fileType !== selectedType) {
        return false;
      }
      if (onlyFavorites && !doc.isFavorite) return false;
      if (!keyword) return true;
      return (
        doc.title.toLowerCase().includes(keyword) ||
        doc.courseName.toLowerCase().includes(keyword) ||
        doc.courseCode.toLowerCase().includes(keyword) ||
        doc.uploadedBy.toLowerCase().includes(keyword)
      );
    })
    .sort((a, b) => {
      const pinned = Number(b.id === FEATURED_DOCUMENT_ID) - Number(a.id === FEATURED_DOCUMENT_ID);
      return pinned || (sortBy === "downloads"
        ? b.downloads - a.downloads
        : b.uploadedAt.localeCompare(a.uploadedAt));
    });

  const total = demoMode === "empty" ? 0 : filteredDocs.length;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const firstIndex = (currentPage - 1) * PAGE_SIZE;
  const pageDocs = filteredDocs.slice(firstIndex, firstIndex + PAGE_SIZE);
  const { visibleItems: mobileDocs, remaining, loadMore } = usePagedSlice(
    filteredDocs,
    10,
    JSON.stringify([query, selectedCourse, selectedType, sortBy, onlyFavorites, isMobile]),
  );
  const activeFilterCount = Number(selectedCourse !== "all") + Number(selectedType !== "all")
    + Number(sortBy !== "downloads") + Number(onlyFavorites);
  const pageNumbers = Array.from({ length: pageCount }, (_, i) => i + 1).filter(
    (number) =>
      pageCount <= 7 ||
      number === 1 ||
      number === pageCount ||
      Math.abs(number - currentPage) <= 1,
  );

  function resetFilters() {
    setQuery("");
    setSelectedCourse("all");
    setSelectedType("all");
    setOnlyFavorites(false);
    if (isMobile) setSortBy("downloads");
    setPage(1);
    retryDemo();
  }

  function handleLoadMore() {
    const nextIndex = mobileDocs.length + 1;
    loadMore();
    window.requestAnimationFrame(() => {
      documentListRef.current
        ?.querySelector<HTMLButtonElement>(`.dash-doc-card:nth-child(${nextIndex}) button`)
        ?.focus();
    });
  }

  const filterControls = (
    <div className="library-filter-controls">
      <div className="dash-field">
        <span className="dash-label">Môn học</span>
        <KmaSelect
          value={selectedCourse}
          onChange={selectCourse}
          ariaLabel="Lọc theo môn học"
          options={[{ value: "all", label: "Môn học: Tất cả" }, ...subjects.map(({ code, name }) => ({ value: code, label: `${code} — ${name}` }))]}
        />
      </div>

      <div className="dash-field">
        <span className="dash-label">Loại tài liệu</span>
        <KmaSelect
          value={selectedType}
          onChange={(value) => {
            setSelectedType(value);
            setPage(1);
          }}
          ariaLabel="Lọc theo loại tài liệu"
          options={[
            { value: "all", label: "Loại: Tất cả" },
            { value: "PDF", label: "PDF" },
            { value: "SLIDE", label: "SLIDE" },
            { value: "DE-THI", label: "Đề thi" },
            { value: "DOC", label: "DOC" },
          ]}
        />
      </div>

      <div className="dash-field">
        <span className="dash-label">Sắp xếp</span>
        <KmaSelect<"downloads" | "newest">
          value={sortBy}
          onChange={(value) => {
            setSortBy(value);
            setPage(1);
          }}
          ariaLabel="Sắp xếp tài liệu"
          options={[{ value: "downloads", label: "Tải nhiều nhất" }, { value: "newest", label: "Mới nhất" }]}
        />
      </div>

      <button
        type="button"
        aria-pressed={onlyFavorites}
        className={`dash-chip library-favorites ${onlyFavorites ? "dash-chip--active" : ""}`}
        onClick={() => {
          setOnlyFavorites((v) => !v);
          setPage(1);
        }}
      >
        <Heart size={14} fill={onlyFavorites ? "currentColor" : "none"} />
        Yêu thích
        <span className="library-favorite-count">
          ({docs.filter((d) => d.isFavorite).length})
        </span>
        <span className="library-favorite-switch" aria-hidden="true" />
      </button>
    </div>
  );

  return (
      <main className="dash-main pg-library library-mobile">
        <div className="dash-stack library-stack">
          <LibraryHero
            documents={docs}
            query={query}
            onQueryChange={handleQueryChange}
            onViewDocument={(doc) => window.alert(`Chi tiết tài liệu mẫu: ${doc.title}\nMôn: ${doc.courseName}`)}
            showContribute={showContribute}
            hasContributeNotice={contribNotice !== null}
            onContribute={() => setShowContribute((value) => !value)}
          />

          {demoMode === "normal" && (
            <LibrarySuggest
              documents={docs}
              featuredId={FEATURED_DOCUMENT_ID}
              onViewDocument={(doc) =>
                window.alert(
                  `Chi tiết tài liệu mẫu: ${doc.title}\nMôn: ${doc.courseName}`,
                )
              }
            />
          )}

          {contribNotice && (
            <div className="dash-toast library-toast" role="status">
              {contribNotice}
            </div>
          )}

          {/* Form đóng góp tài liệu chờ duyệt (đặc tả A7) */}
          {showContribute && (
            <form
              id="library-contribute"
              className="dash-card dash-stack library-contrib-form"
              onSubmit={handleSubmitContribute}
            >
              <h2 className="dash-card-title library-contrib-title">
                Đóng góp tài liệu mới (Chờ quản trị viên duyệt)
              </h2>
              <div className="dash-form-grid">
                <label className="dash-field">
                  <span className="dash-label">Tiêu đề tài liệu *</span>
                  <input
                    type="text"
                    className="dash-input"
                    required
                    placeholder="VD: Tổng hợp đề cương ôn tập Mạng máy tính"
                    value={contribTitle}
                    onChange={(e) => setContribTitle(e.target.value)}
                  />
                </label>
                <label className="dash-field">
                  <span className="dash-label">Tệp đính kèm (mô phỏng)</span>
                  <input type="file" className="dash-input" />
                </label>
              </div>
              <div className="library-contrib-actions">
                <button
                  type="button"
                  className="dash-btn dash-btn--sm"
                  onClick={() => setShowContribute(false)}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="dash-btn dash-btn--primary dash-btn--sm"
                >
                  Gửi chờ duyệt
                </button>
              </div>
            </form>
          )}

          <div className="library-workspace">
          <div className="dash-card dash-library-sticky-bar library-toolbar">
            {isMobile ? (
              <div className="library-mobile-search-row">
                <form className="library-mobile-search" role="search" onSubmit={(event) => event.preventDefault()}>
                  <Search size={18} aria-hidden="true" />
                  <input
                    type="search"
                    placeholder="Tìm tài liệu, môn học, tác giả..."
                    value={query}
                    onChange={(event) => handleQueryChange(event.target.value)}
                    aria-label="Tìm kiếm tài liệu"
                    aria-controls="library-documents"
                  />
                </form>
                <button
                  type="button"
                  className="kma-mobile-control library-mobile-filter-button"
                  aria-haspopup="dialog"
                  aria-expanded={filtersOpen}
                  aria-controls="library-mobile-filters"
                  onClick={() => setFiltersOpen(true)}
                >
                  <SlidersHorizontal size={17} aria-hidden="true" />
                  Bộ lọc <span className="library-mobile-filter-count">({activeFilterCount})</span>
                </button>
              </div>
            ) : filterControls}

              <span className="library-result-count" role="status" aria-live="polite">
                {demoMode === "loading" ? "Đang tải tài liệu..." : demoMode === "error" ? "" : (
                  <>Hiển thị <strong>{total ? (isMobile ? 1 : firstIndex + 1) : 0}–{isMobile ? Math.min(mobileDocs.length, total) : Math.min(firstIndex + PAGE_SIZE, total)}</strong> trên <strong>{total}</strong> tài liệu</>
                )}
              </span>
            {(selectedCourse !== "all" || selectedType !== "all" || keyword || onlyFavorites) && (
              <div className="library-filter-chips" aria-label="Bộ lọc đang áp dụng">
                <span>Đang lọc:</span>
                {selectedCourse !== "all" && (
                  <button type="button" onClick={() => selectCourse("all")} aria-label={`Bỏ lọc môn ${selectedCourse}`}>
                    {selectedCourse}<X size={12} aria-hidden="true" />
                  </button>
                )}
                {selectedType !== "all" && (
                  <button type="button" onClick={() => { setSelectedType("all"); setPage(1); }} aria-label="Bỏ lọc loại tài liệu">
                    {selectedType === "DE-THI" ? "Đề thi" : selectedType}<X size={12} aria-hidden="true" />
                  </button>
                )}
                {keyword && (
                  <button type="button" onClick={() => { setQuery(""); setPage(1); }} aria-label="Bỏ từ khóa tìm kiếm">
                    <span>“{query.trim()}”</span><X size={12} aria-hidden="true" />
                  </button>
                )}
                {onlyFavorites && (
                  <button type="button" onClick={() => { setOnlyFavorites(false); setPage(1); }} aria-label="Bỏ lọc yêu thích">
                    Yêu thích<X size={12} aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>

          <section id="library-documents" className="library-document-scroll" aria-labelledby="library-results-title" tabIndex={0}>
            <div className="dash-section-head">
              <h2 className="dash-section-title" id="library-results-title">Danh sách tài liệu</h2>
            </div>

            {demoMode === "loading" ? (
              <DataSkeleton variant="cards" count={4} />
            ) : demoMode === "error" ? (
              <ErrorState
                title="Không thể tải thư viện tài liệu"
                message="Máy chủ lưu trữ tài liệu tạm thời không phản hồi. Vui lòng thử lại."
                onRetry={retryDemo}
              />
            ) : demoMode === "empty" || filteredDocs.length === 0 ? (
              <EmptyState
                title="Không tìm thấy tài liệu phù hợp"
                description="Thử đổi từ khóa tìm kiếm, chọn môn học khác hoặc đặt lại bộ lọc."
                actionLabel="Đặt lại bộ lọc"
                onAction={resetFilters}
              />
            ) : (
              <div ref={documentListRef} id="library-document-list" className="dash-library-grid">
                {(isMobile ? mobileDocs : pageDocs).map((doc) => (
                  <LibraryCard
                    key={doc.id}
                    doc={doc}
                    featured={doc.id === FEATURED_DOCUMENT_ID}
                    onToggleFavorite={handleToggleFavorite}
                  />
                ))}
              </div>
            )}

            {isMobile && demoMode === "normal" && filteredDocs.length > 0 && (
              <LoadMore remaining={remaining} onClick={handleLoadMore} controls="library-document-list" />
            )}

            {!isMobile && demoMode !== "loading" && demoMode !== "error" && pageCount > 1 && (
              <nav className="library-pagination" aria-label="Phân trang tài liệu">
                <button
                  type="button"
                  className="library-page-button"
                  disabled={currentPage === 1}
                  onClick={() => setPage(currentPage - 1)}
                  aria-controls="library-documents"
                >
                  Trước
                </button>
                {pageNumbers.map((number, index) => (
                  <Fragment key={number}>
                    {index > 0 && number - pageNumbers[index - 1] > 1 && (
                      <span className="library-page-ellipsis" aria-hidden="true">…</span>
                    )}
                    <button
                      type="button"
                      className="library-page-button"
                      aria-label={`Trang ${number}`}
                      aria-current={number === currentPage ? "page" : undefined}
                      aria-controls="library-documents"
                      onClick={() => setPage(number)}
                    >
                      {number}
                    </button>
                  </Fragment>
                ))}
                <button
                  type="button"
                  className="library-page-button"
                  disabled={currentPage === pageCount}
                  onClick={() => setPage(currentPage + 1)}
                  aria-controls="library-documents"
                >
                  Sau
                </button>
              </nav>
            )}
          </section>
          </div>
        </div>
        {isMobile && (
          <>
            <BottomSheet open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Bộ lọc tài liệu">
              <div id="library-mobile-filters" className="library-mobile-filter-sheet">
                {filterControls}
                <p className="library-mobile-filter-summary" role="status">
                  {activeFilterCount} bộ lọc đang bật · {total} tài liệu
                </p>
                <div className="library-mobile-filter-actions">
                  <button type="button" className="kma-mobile-control" onClick={resetFilters}>Xóa lọc</button>
                  <button type="button" className="kma-mobile-control library-mobile-apply" onClick={() => setFiltersOpen(false)}>Áp dụng</button>
                </div>
              </div>
            </BottomSheet>
            <ScrollTopButton />
          </>
        )}
      </main>
  );
}
