"use client";

import { useEffect, useRef } from "react";
import { ArrowRight, Newspaper, Search } from "lucide-react";
import { NEWS_CATEGORY_LABELS, type NewsPost } from "@/lib/mock/dashboard";
import { NewsReadMark } from "./NewsCard";
import "./news-hero.css";

interface NewsHeroProps {
  posts: NewsPost[];
  unreadCount: number;
  query: string;
  onQueryChange: (value: string) => void;
  onViewDetail: (post: NewsPost) => void;
  emptyNote: string;
}

export default function NewsHero({ posts, unreadCount, query, onQueryChange, onViewDetail, emptyNote }: NewsHeroProps) {
  const newestPosts = [...posts]
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .slice(0, 3);
  const newestId = newestPosts[0]?.id;
  const papersRef = useRef<HTMLDivElement>(null);
  const introPlayed = useRef(false);

  useEffect(() => {
    if (!newestId || introPlayed.current) return;
    introPlayed.current = true;
    const papers = papersRef.current;
    papers?.classList.add("news-hero-papers--enter");
    const timer = window.setTimeout(() => papers?.classList.remove("news-hero-papers--enter"), 1100);
    return () => {
      window.clearTimeout(timer);
      papers?.classList.remove("news-hero-papers--enter");
    };
  }, [newestId]);

  return (
    <header className="news-hero">
      <span className="news-hero-corners" aria-hidden="true">
        <span className="news-hero-corner news-hero-corner--tl" />
        <span className="news-hero-corner news-hero-corner--tr" />
        <span className="news-hero-corner news-hero-corner--bl" />
        <span className="news-hero-corner news-hero-corner--br" />
      </span>
      <div className="news-hero-copy">
        <div className="news-hero-titlebar">
          <span className="news-hero-logo" aria-hidden="true"><Newspaper size={32} strokeWidth={2.2} /></span>
          <h1>Bảng tin <span>KMA</span></h1>
        </div>
        <p className="news-hero-status" role="status">
          {unreadCount > 0 ? <><strong>{unreadCount}</strong> tin chưa đọc</> : "Bạn đã đọc hết tin mới"}
        </p>
        <div className="dash-hero-search">
          <Search size={20} aria-hidden="true" />
          <input
            type="search"
            placeholder="Tìm tin tức, học bổng..."
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            aria-label="Tìm kiếm tin tức"
          />
        </div>
      </div>

      <div ref={papersRef} className="news-hero-papers" aria-label="Tin mới nhất">
        {newestPosts.length === 0 ? <p className="news-hero-empty">{emptyNote}</p> : newestPosts.map((post, index) => (
          <div className={`news-hero-slot news-hero-slot--${index}`} key={index}>
            {index === 0 ? (
              <article className={`news-hero-paper news-hero-paper--main ${post.isRead ? "news-hero-paper--read" : ""}`}>
                <span className="news-paper-pin" aria-hidden="true" />
                <NewsReadMark postId={post.id} isRead={post.isRead} />
                <span className="news-pixel-category" data-category={post.category}>{NEWS_CATEGORY_LABELS[post.category]}</span>
                <h2 className="news-hero-paper-title">{post.title}</h2>
                <div className="news-hero-paper-meta">
                  <time dateTime={post.publishedAt}>{new Date(post.publishedAt).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" })}</time>
                  <span aria-hidden="true">·</span>
                  <span className="news-hero-paper-source" title={post.sourceName}>{post.sourceName}</span>
                </div>
                <button type="button" className="news-hero-read" onClick={() => onViewDetail(post)}>Đọc ngay <ArrowRight size={18} aria-hidden="true" /></button>
              </article>
            ) : (
              <button
                type="button"
                className={`news-hero-paper news-hero-paper--back ${post.isRead ? "news-hero-paper--read" : ""}`}
                onClick={() => onViewDetail(post)}
                aria-label={`Đọc bài: ${post.title}`}
              >
                <NewsReadMark postId={post.id} isRead={post.isRead} />
                <span className="news-pixel-category" data-category={post.category}>{NEWS_CATEGORY_LABELS[post.category]}</span>
                <span className="news-hero-paper-title">{post.title}</span>
              </button>
            )}
          </div>
        ))}
      </div>
    </header>
  );
}
