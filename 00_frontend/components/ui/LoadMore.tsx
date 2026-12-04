"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import "./mobile-ui.css";

/** Pass a stable key made from the active filters; changing it returns to page one. */
export function usePagedSlice<T>(items: readonly T[], pageSize = 10, resetKey: string | number = "") {
  const [paging, setPaging] = useState({ resetKey, pageSize, limit: pageSize });
  const hasReset = paging.resetKey !== resetKey || paging.pageSize !== pageSize;
  const limit = hasReset ? pageSize : paging.limit;

  if (hasReset) {
    setPaging({ resetKey, pageSize, limit: pageSize });
  }

  return {
    visibleItems: items.slice(0, limit),
    remaining: Math.max(0, items.length - limit),
    loadMore: () => setPaging((previous) => ({ ...previous, limit: previous.limit + pageSize })),
  };
}

export interface LoadMoreProps {
  remaining: number;
  onClick: () => void;
  controls?: string;
}

export default function LoadMore({ remaining, onClick, controls }: LoadMoreProps) {
  if (remaining <= 0) return null;

  return (
    <button type="button" className="kma-mobile-control kma-load-more" onClick={onClick} aria-controls={controls}>
      Xem thêm (còn {remaining})
      <ChevronDown size={18} aria-hidden="true" />
    </button>
  );
}
