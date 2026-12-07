"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchNews } from "@/lib/newsApi";
import type { NewsCategory, NewsPost } from "@/lib/mock/dashboard";

type Filter = "all" | NewsCategory;

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "Tất cả" },
  { key: "hoc-vu", label: "Học vụ" },
  { key: "hoc-bong", label: "Học bổng" },
  { key: "su-kien", label: "Sự kiện" },
  { key: "thong-bao", label: "Thông báo" },
];

const LABEL: Record<NewsCategory, string> = {
  "hoc-vu": "Học vụ",
  "hoc-bong": "Học bổng",
  "su-kien": "Sự kiện",
  "thong-bao": "Thông báo",
};

function ddmm(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export default function HomeNews() {
  const [posts, setPosts] = useState<NewsPost[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    let cancelled = false;
    fetchNews({ limit: 24 })
      .then((list) => {
        if (cancelled) return;
        setPosts([...list].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)));
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [tries]);

  function retry() {
    setFailed(false);
    setPosts(null);
    setTries((n) => n + 1);
  }

  const shown = (posts ?? []).filter((p) => filter === "all" || p.category === filter).slice(0, 4);

  return (
    <section className="home-sec home-news" id="tintuc">
      <div className="home-news-head">
        <h2>Tin mới từ <mark>Học viện</mark></h2>
        <Link className="home-news-all" href="/dashboard/news">Xem tất cả →</Link>
      </div>
      <div className="home-news-chips">
        {FILTERS.map((f) => (
          <button key={f.key} type="button" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>
            {f.label}
          </button>
        ))}
      </div>

      {failed ? (
        <div className="home-news-state" role="alert">
          <p>Chưa tải được tin</p>
          <button className="home-btn home-sm" type="button" onClick={retry}>Thử lại</button>
        </div>
      ) : posts === null ? (
        <div className="home-news-grid" aria-busy="true" aria-label="Đang tải tin">
          {[0, 1, 2, 3].map((i) => (
            <div className="home-news-card home-news-skel" key={i} aria-hidden="true" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <div className="home-news-state" role="status">
          <p>Chưa có tin nào</p>
        </div>
      ) : (
        <div className="home-news-grid">
          {shown.map((p) => (
            <Link className="home-news-card" href="/dashboard/news" key={p.id}>
              <span className={`home-news-tag home-news-${p.category}`}>{LABEL[p.category]}</span>
              <strong>{p.title}</strong>
              <p>{p.summary}</p>
              <time dateTime={p.publishedAt}>{ddmm(p.publishedAt)}</time>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
