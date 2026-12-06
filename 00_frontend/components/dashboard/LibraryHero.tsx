"use client";

import { Library, Search, Upload, X } from "lucide-react";
import type { DocumentItem } from "@/lib/mock/dashboard";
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

/**
 * Hero Thư viện Neo-brutalism: dải vàng thấp (#ffd979) gồm tiêu đề lớn bên trái,
 * ô tìm kiếm viền dày ở giữa, và nút Đóng góp tài liệu nền đen chữ vàng bên phải.
 * Không hiển thị hay tải Foxy thủ thư.
 */
export default function LibraryHero({
  query = "",
  onQueryChange,
  showContribute,
  hasContributeNotice,
  onContribute,
}: LibraryHeroProps) {
  return (
    <header className="library-hero" aria-labelledby="library-hero-title">
      <div className="library-hero-head">
        <h1
          id="library-hero-title"
          className="dash-title-plate dash-title-plate--cream"
        >
          <span className="dash-title-plate-ico" aria-hidden="true">
            <Library size={20} strokeWidth={2.4} />
          </span>
          <span className="dash-title-plate-text">Thư viện</span>
        </h1>
        <p className="library-hero-subtitle">
          Kho bài giảng, slide và đề thi cho sinh viên KMA.
        </p>
      </div>

      <form
        className="library-hero-search"
        role="search"
        onSubmit={(event) => event.preventDefault()}
      >
        <Search size={18} strokeWidth={2.5} aria-hidden="true" />
        <input
          type="search"
          placeholder="Tìm tài liệu, môn học, tác giả..."
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          aria-label="Tìm kiếm tài liệu"
          aria-controls="library-documents"
        />
        {query && (
          <button
            type="button"
            className="library-hero-clear"
            aria-label="Xóa từ khóa tìm kiếm"
            onClick={() => onQueryChange("")}
          >
            <X size={14} strokeWidth={2.6} aria-hidden="true" />
          </button>
        )}
      </form>

      <button
        type="button"
        className="library-contribute-btn"
        onClick={onContribute}
        aria-expanded={showContribute}
        aria-controls="library-contribute"
      >
        <Upload size={16} strokeWidth={2.5} aria-hidden="true" />
        <span>Đóng góp tài liệu</span>
        {hasContributeNotice && (
          <span
            className="library-contribute-count"
            aria-label="1 thông báo đóng góp mới"
          >
            1
          </span>
        )}
      </button>
    </header>
  );
}
