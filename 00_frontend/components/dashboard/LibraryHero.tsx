"use client";

import { Library, Search } from "lucide-react";

interface LibraryHeroProps {
  query: string;
  onQueryChange: (value: string) => void;
  showContribute: boolean;
  onContribute: () => void;
}

export default function LibraryHero({ query, onQueryChange, showContribute, onContribute }: LibraryHeroProps) {
  return (
    <header className="library-hero">
      <div>
        <h1 className="library-title"><Library size={24} aria-hidden="true" />Thư viện</h1>
        <p className="library-muted">Tài liệu học tập do sinh viên chia sẻ và được quản trị viên duyệt.</p>
      </div>
      <label className="library-search">
        <Search size={18} aria-hidden="true" />
        <input className="library-input" type="search" placeholder="Tìm tài liệu, mô tả..." aria-label="Tìm kiếm tài liệu"
          aria-controls="library-documents" value={query} onChange={(event) => onQueryChange(event.target.value)} />
      </label>
      <button type="button" className="library-button" aria-expanded={showContribute} aria-controls="library-contribute" onClick={onContribute}>
        {showContribute ? "Đóng biểu mẫu" : "Đóng góp tài liệu"}
      </button>
    </header>
  );
}
