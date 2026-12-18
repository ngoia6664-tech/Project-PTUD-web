"use client";

import { useState } from "react";
import "./pagination.css";

// shortcut: phân trang phía client, khi tin > vài trăm thì chuyển sang limit/offset ở API
export function usePagination<T>(items: readonly T[], pageSize = 10, resetKey: string | number = "") {
  const size = Math.max(1, Math.floor(pageSize));
  const [paging, setPaging] = useState({ resetKey, pageSize: size, page: 1 });
  const totalPages = Math.max(1, Math.ceil(items.length / size));
  const hasReset = paging.resetKey !== resetKey || paging.pageSize !== size;
  const page = hasReset ? 1 : Math.min(paging.page, totalPages);

  // Điều chỉnh ngay trong render như usePagedSlice, tránh một lượt hiển thị trang cũ.
  if (hasReset || page !== paging.page) {
    setPaging({ resetKey, pageSize: size, page });
  }

  return {
    pageItems: items.slice((page - 1) * size, page * size),
    page,
    totalPages,
    setPage: (nextPage: number) => setPaging({
      resetKey,
      pageSize: size,
      page: Math.max(1, Math.min(totalPages, Math.floor(nextPage))),
    }),
  };
}

interface PaginationProps {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  label: string;
}

export default function Pagination({ page, totalPages, onChange, label }: PaginationProps) {
  if (totalPages <= 1) return null;

  const pages = totalPages <= 7
    ? Array.from({ length: totalPages }, (_, index) => index + 1)
    : [...new Set([1, page - 1, page, page + 1, totalPages])]
      .filter((number) => number >= 1 && number <= totalPages)
      .sort((a, b) => a - b);

  return (
    <nav className="ui-pagination" aria-label={label}>
      <button type="button" className="ui-pagination-button" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        ‹ Trước
      </button>
      <span className="ui-pagination-numbers">
        {pages.map((number, index) => (
          <span className="ui-pagination-slot" key={number}>
            {index > 0 && number - pages[index - 1] > 1 && (
              <span className="ui-pagination-gap" aria-hidden="true">…</span>
            )}
            <button
              type="button"
              className="ui-pagination-button"
              aria-label={`Trang ${number}`}
              aria-current={number === page ? "page" : undefined}
              onClick={() => onChange(number)}
            >
              {number}
            </button>
          </span>
        ))}
      </span>
      <span className="ui-pagination-summary" aria-live="polite" aria-atomic="true">Trang {page}/{totalPages}</span>
      <button type="button" className="ui-pagination-button" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        Sau ›
      </button>
    </nav>
  );
}
