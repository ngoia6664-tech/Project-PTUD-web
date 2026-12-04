"use client";

import { useEffect, useRef, useState } from "react";
import { Library, Search, Upload } from "lucide-react";
import type { DocumentItem } from "@/lib/mock/dashboard";
import { mountLibraryFoxy } from "./library-foxy";
import "./library-hero.css";

interface LibraryHeroProps {
  documents?: readonly DocumentItem[] | null;
  query?: string;
  onQueryChange: (value: string) => void;
  onViewDocument?: (document: DocumentItem) => void;
  showContribute: boolean;
  hasContributeNotice: boolean;
  onContribute: () => void;
}

export default function LibraryHero({
  documents,
  query = "",
  onQueryChange,
  onViewDocument,
  showContribute,
  hasContributeNotice,
  onContribute,
}: LibraryHeroProps) {
  const heroRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const spriteRef = useRef<HTMLSpanElement>(null);
  const nookRef = useRef<HTMLSpanElement>(null);
  const [selection, setSelection] = useState({ index: 0, direction: 0 });
  const suggestions = documents?.slice(0, 3) ?? [];
  const suggestionIndex = selection.index % (suggestions.length || 1);
  const suggestion = suggestions[suggestionIndex];
  const suggestionTitle = suggestion?.title || "Chưa có gợi ý tài liệu";
  const subjectCode = suggestion?.courseCode || "KMA";
  const subjectName = suggestion?.courseName || "Thư viện";
  const subjectTone = Array.from(suggestion?.courseCode || suggestion?.courseName || "").reduce(
    (hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 0,
  ) % 5;
  const suggestionMeta = suggestion
    ? `${suggestion.fileType === "DE-THI" ? "Đề thi" : suggestion.fileType || "—"} · ${suggestion.fileSize || "—"} · ${suggestion.downloads?.toLocaleString("vi-VN") ?? "—"} lượt tải`
    : "Gợi ý sẽ hiện khi có tài liệu";

  function showSuggestion(index: number) {
    if (suggestions.length < 2) return;
    setSelection({
      index: (index + suggestions.length) % suggestions.length,
      direction: index < suggestionIndex ? -1 : 1,
    });
  }

  useEffect(() => {
    const title = titleRef.current;
    const slot = title?.parentElement;
    if (!title || !slot) return;
    let disposed = false;
    function fitTitle() {
      if (disposed || !title || !slot) return;
      title.style.setProperty("--library-title-scale", String(Math.min(1, slot.clientWidth / title.scrollWidth)));
    }
    const observer = new ResizeObserver(fitTitle);
    observer.observe(slot);
    observer.observe(title);
    fitTitle();
    void document.fonts.ready.then(fitTitle);
    return () => { disposed = true; observer.disconnect(); };
  }, []);

  useEffect(() => {
    const hero = heroRef.current;
    const sprite = spriteRef.current;
    if (!hero || !sprite) return;
    return mountLibraryFoxy(hero, sprite);
  }, []);

  useEffect(() => {
    const nook = nookRef.current;
    if (!nook) return;
    const root = document.documentElement;
    let disposed = false;
    let activeTheme = "";
    let scene: HTMLImageElement | null = null;
    function loadScene() {
      const theme = root.dataset.theme === "dark" ? "night" : "day";
      if (!nook || theme === activeTheme) return;
      activeTheme = theme;
      if (scene) { scene.onload = null; scene.onerror = null; }
      if (nook.getAttribute(`data-${theme}-ready`) === "true") return;
      const nextScene = new window.Image();
      scene = nextScene;
      nextScene.onload = () => {
        if (disposed || activeTheme !== theme || !nextScene.naturalWidth) return;
        nook.style.setProperty(`--library-nook-${theme}`, `url("${nextScene.src}")`);
        nook.setAttribute(`data-${theme}-ready`, "true");
      };
      nextScene.onerror = () => { /* Keep the CSS scene if this theme's art is unavailable. */ };
      nextScene.src = `/foxy-library/lib-nook-${theme}.webp`;
    }
    const observer = new MutationObserver(loadScene);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    loadScene();
    return () => {
      disposed = true;
      observer.disconnect();
      if (scene) { scene.onload = null; scene.onerror = null; }
    };
  }, []);

  return (
    <header ref={heroRef} className="library-hero" aria-labelledby="library-hero-title">
      <span className="library-hero-corners" aria-hidden="true">
        {["tl", "tr", "bl", "br"].map((corner) => <i key={corner} className={`library-hero-corner library-hero-corner--${corner}`} />)}
      </span>

      <div className="library-hero-copy">
        <div className="library-hero-titlebar">
          <span className="library-hero-logo" aria-hidden="true"><Library size={32} strokeWidth={2.2} /></span>
          <div className="library-hero-title-slot"><h1 ref={titleRef} id="library-hero-title">Thư viện <span>tài liệu</span></h1></div>
        </div>
        <p className="library-hero-subtitle">Kho bài giảng, slide và đề thi cho sinh viên KMA</p>
        <div className="library-hero-mode-row">
          <div className="library-hero-modes" role="group" aria-label="Chế độ thư viện">
            <button type="button" className="library-hero-search-mode" aria-pressed="true" onClick={() => heroRef.current?.querySelector<HTMLInputElement>("input[type=search]")?.focus()}>Tìm tài liệu</button>
            {/* Future AI requests must use our own backend endpoint; API keys never belong in the frontend. */}
            <button type="button" className="library-hero-foxy-mode" aria-disabled="true" title="Hỏi Foxy sắp có — chế độ này chưa khả dụng">Hỏi Foxy <span>Sắp có</span></button>
          </div>
          <div className="library-hero-question-slot">
            <p className="library-hero-question" hidden={query.length > 0}><span>Bạn đang tìm tài liệu gì?</span></p>
          </div>
        </div>
        <form className="library-hero-search" role="search" onSubmit={(event) => event.preventDefault()}>
          <Search size={19} aria-hidden="true" />
          <input type="search" placeholder="Tìm tài liệu, môn học, tác giả..." value={query} onChange={(event) => onQueryChange(event.target.value)} aria-label="Tìm kiếm tài liệu" aria-controls="library-documents" />
        </form>
      </div>

      <div className="library-hero-recommendations">
        <section className="library-suggestion" aria-labelledby="library-suggestion-label">
          <div className="library-suggestion-header">
            <h2 id="library-suggestion-label"><span className="library-suggestion-sparkle" aria-hidden="true" />Foxy gợi ý</h2>
            <div className="library-suggestion-controls" role="group" aria-label="Chọn gợi ý tài liệu">
              <button
                type="button"
                className="library-suggestion-arrow"
                aria-label="Gợi ý trước"
                aria-controls="library-suggestion-document"
                disabled={suggestions.length < 2}
                onClick={() => showSuggestion(suggestionIndex - 1)}
              >‹</button>
              <div className="library-suggestion-dots">
                {suggestions.map((document, index) => (
                  <button
                    key={document.id || index}
                    type="button"
                    className="library-suggestion-dot"
                    aria-label={`Gợi ý ${index + 1}: ${document.title || "Tài liệu"}`}
                    aria-pressed={index === suggestionIndex}
                    aria-controls="library-suggestion-document"
                    onClick={() => showSuggestion(index)}
                  ><span aria-hidden="true" /></button>
                ))}
              </div>
              <button
                type="button"
                className="library-suggestion-arrow"
                aria-label="Gợi ý tiếp theo"
                aria-controls="library-suggestion-document"
                disabled={suggestions.length < 2}
                onClick={() => showSuggestion(suggestionIndex + 1)}
              >›</button>
            </div>
          </div>
          <div
            key={`${suggestionIndex}-${suggestion?.id ?? "empty"}`}
            id="library-suggestion-document"
            className="library-suggestion-body"
            data-direction={selection.direction}
          >
            <div className="library-suggestion-cover" data-subject-tone={subjectTone} aria-hidden="true">
              <span className="library-suggestion-code">{subjectCode}</span>
              <span className="library-suggestion-subject">{subjectName}</span>
            </div>
            <div className="library-suggestion-details">
              <h3 className="library-suggestion-title" title={suggestionTitle}>{suggestionTitle}</h3>
              <div className="library-suggestion-footer">
                <p className="library-suggestion-meta" title={suggestionMeta}>{suggestionMeta}</p>
                <button
                  type="button"
                  className="library-suggestion-view"
                  disabled={!suggestion || !onViewDocument}
                  onClick={() => { if (suggestion) onViewDocument?.(suggestion); }}
                >Xem tài liệu</button>
              </div>
            </div>
          </div>
          <p className="library-suggestion-announcement" role="status" aria-live="polite" aria-atomic="true">
            {suggestion ? `Gợi ý ${suggestionIndex + 1} trên ${suggestions.length}: ${suggestionTitle}. ${subjectName}. ${suggestionMeta}` : suggestionTitle}
          </p>
        </section>
        <button type="button" className="library-contribute-tray" onClick={onContribute} aria-expanded={showContribute} aria-controls="library-contribute">
          <Upload size={15} aria-hidden="true" />Đóng góp tài liệu
          {hasContributeNotice && <span className="library-contribute-count" aria-label="1 thông báo đóng góp mới">1</span>}
        </button>
      </div>

      <span ref={nookRef} className="library-nook" aria-hidden="true">
        <span className="library-nook-lamp"><i /></span>
        <span className="library-nook-art" />
        <span className="library-foxy"><span ref={spriteRef} className="library-foxy-sprite" /></span>
        <span className="library-nook-counter" />
      </span>
    </header>
  );
}
