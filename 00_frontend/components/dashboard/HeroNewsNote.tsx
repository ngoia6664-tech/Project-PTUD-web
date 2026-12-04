"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MOCK_NEWS_RESPONSE, NEWS_CATEGORY_LABELS, type NewsPost } from "@/lib/mock/dashboard";
import { fetchNews } from "@/lib/newsApi";
import "./hero-news-note.css";

/** Ghi chú ghim tin mới nhất ở cột phải hero; API lỗi/rỗng thì dùng tin mẫu để luôn có nội dung. */
export default function HeroNewsNote() {
  const [post, setPost] = useState<NewsPost | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "none">("loading");
  useEffect(() => {
    let cancelled = false;
    fetchNews({ limit: 1 })
      .then((items) => {
        if (cancelled) return;
        const p = items[0] ?? MOCK_NEWS_RESPONSE.data[0] ?? null;
        setPost(p);
        setState(p ? "ok" : "none");
      })
      .catch(() => {
        if (cancelled) return;
        const p = MOCK_NEWS_RESPONSE.data[0] ?? null;
        setPost(p);
        setState(p ? "ok" : "none");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state === "none") return null;
  if (state === "loading" || !post) return <div className="hero-note hero-note--skeleton" aria-hidden="true" />;
  const date = new Date(post.publishedAt).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
  return (
    <Link href={`/dashboard/news?post=${encodeURIComponent(post.id)}`} className="hero-note">
      <span className="hero-note-pin" aria-hidden="true" />
      <span className="hero-note-top">
        <span className="hero-note-label">Tin mới nhất</span>
        <span className="hero-note-date">{date}</span>
      </span>
      <span className="hero-note-title">{post.title}</span>
      <span className="hero-note-foot">
        <span className="hero-note-cat">{NEWS_CATEGORY_LABELS[post.category]}</span>
        <span className="hero-note-cta">Đọc ngay ›</span>
      </span>
    </Link>
  );
}
