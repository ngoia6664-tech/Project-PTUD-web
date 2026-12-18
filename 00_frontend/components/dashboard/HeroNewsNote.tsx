"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { NEWS_CATEGORY_LABELS, type NewsPost } from "@/lib/mock/dashboard";
import { fetchNews } from "@/lib/newsApi";
import { DataSkeleton } from "@/components/ui/DataStates";
import "./hero-news-note.css";

/** Chỉ ghim tin thật; ẩn khối khi API lỗi hoặc chưa có tin. */
export default function HeroNewsNote() {
  const [post, setPost] = useState<NewsPost | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "none">("loading");
  useEffect(() => {
    let cancelled = false;
    fetchNews({ limit: 1 })
      .then((items) => {
        if (cancelled) return;
        const p = items[0] ?? null;
        setPost(p);
        setState(p ? "ok" : "none");
      })
      .catch(() => {
        if (cancelled) return;
        setPost(null);
        setState("none");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state === "none") return null;
  if (state === "loading" || !post) return <DataSkeleton variant="list" count={1} />;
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
