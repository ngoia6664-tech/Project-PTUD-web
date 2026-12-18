"use client";

import { ArrowUpRight } from "lucide-react";
import { DOCUMENT_CATEGORIES, type LibraryDocument } from "@/lib/libraryApi";

export default function LibrarySuggest({ documents }: { documents: readonly LibraryDocument[] }) {
  const newest = [...documents].sort((a, b) => b.id - a.id).slice(0, 3);
  if (!newest.length) return null;
  return (
    <section aria-labelledby="library-suggest-title">
      <h2 id="library-suggest-title" className="library-section-title">Mới chia sẻ</h2>
      <div className="library-suggest-grid">
        {newest.map((doc) => (
          <div key={doc.id} className="library-recent kma-box">
            <span className="library-chip" data-category={doc.category}>{DOCUMENT_CATEGORIES[doc.category] ?? "Khác"}</span>
            {doc.url ? (
              <a className="library-suggest-link" href={doc.url} target="_blank" rel="noopener noreferrer">
                <span>{doc.title}</span><ArrowUpRight size={18} aria-hidden="true" />
              </a>
            ) : <span>{doc.title} — Liên kết không hợp lệ</span>}
          </div>
        ))}
      </div>
    </section>
  );
}
