"use client";

import { Library, Plus, Search } from "lucide-react";

interface LibraryHeroProps {
  children: React.ReactNode;
  query: string;
  onQueryChange: (value: string) => void;
  showContribute: boolean;
  onContribute: () => void;
}

export default function LibraryHero({ children, query, onQueryChange, showContribute, onContribute }: LibraryHeroProps) {
  return (
    <header className="library-banner lv1">
      <div className="library-heading">
        <h1 className="dash-title-plate">
          <span className="dash-title-plate-ico lv3" aria-hidden="true"><Library size={36} /></span>
          <span className="dash-title-plate-text">Thư viện</span>
        </h1>
        <p className="library-muted">Tài liệu do sinh viên chia sẻ, đã qua kiểm duyệt.</p>
      </div>
      <div className="library-tools">
        <label className="dash-field">
          <span className="dash-label">Tìm kiếm tài liệu</span>
          <span className="library-hero-search lv3">
            <Search size={18} aria-hidden="true" />
            <input type="search" placeholder="Tìm theo tiêu đề, mô tả…"
              aria-controls="library-documents" value={query} onChange={(event) => onQueryChange(event.target.value)} />
          </span>
        </label>
        {children}
        <button type="button" className={`library-button${showContribute ? "" : " library-primary lv1"}`}
          aria-haspopup="dialog" aria-expanded={showContribute} aria-controls="library-contribute" onClick={onContribute}>
          <Plus size={18} aria-hidden="true" />Đóng góp tài liệu
        </button>
      </div>
    </header>
  );
}
