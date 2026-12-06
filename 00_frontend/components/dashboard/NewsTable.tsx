"use client";

import { Fragment } from "react";
import { Bookmark, CheckCircle2, Pin } from "lucide-react";
import { NEWS_CATEGORY_LABELS, type NewsPost } from "@/lib/mock/dashboard";
import { NewsReadMark } from "./NewsCard";

export interface NewsTimeGroup {
  key: "today" | "week" | "older";
  label: string;
  posts: NewsPost[];
}

interface NewsTableProps {
  groups: NewsTimeGroup[];
  selectedPostId: string | null;
  onViewDetail: (post: NewsPost) => void;
  onToggleRead: (id: string) => void;
  onToggleSaved: (id: string) => void;
}

export default function NewsTable({
  groups,
  selectedPostId,
  onViewDetail,
  onToggleRead,
  onToggleSaved,
}: NewsTableProps) {
  return (
    <div className="news-table-wrap">
      <table className="news-table">
        <thead>
          <tr>
            <th scope="col" className="news-th-date">Ngày</th>
            <th scope="col">Tiêu đề</th>
            <th scope="col" className="news-th-source">Nguồn</th>
            <th scope="col" className="news-th-cat">Loại</th>
            <th scope="col" className="news-th-status">Trạng thái</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => (
            <Fragment key={group.key}>
              <tr className="news-table-group-row">
                <th scope="colgroup" colSpan={5}>
                  {group.label}
                </th>
              </tr>
              {group.posts.map((post) => {
                const dateText = new Date(post.publishedAt).toLocaleDateString(
                  "vi-VN",
                  { day: "2-digit", month: "2-digit" },
                );
                const isSelected = selectedPostId === post.id;

                return (
                  <tr
                    key={post.id}
                    className={`news-table-row ${post.isRead ? "is-read" : "is-unread"} ${isSelected ? "is-selected" : ""}`}
                    onClick={() => onViewDetail(post)}
                  >
                    <td className="news-td-date">
                      <time dateTime={post.publishedAt}>{dateText}</time>
                    </td>
                    <td className="news-td-title">
                      <div className="news-td-title-inner">
                        <NewsReadMark postId={post.id} isRead={post.isRead} />
                        <button
                          type="button"
                          className="dash-news-title-btn news-table-title-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            onViewDetail(post);
                          }}
                        >
                          {post.title}
                        </button>
                        {post.isNew && (
                          <span className="news-chip news-chip--new">Mới</span>
                        )}
                        {post.isPinned && (
                          <span className="news-chip news-chip--pinned">
                            <Pin size={10} strokeWidth={2.6} aria-hidden="true" />
                            Ghim
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="news-td-source">{post.sourceName}</td>
                    <td className="news-td-cat">
                      <span
                        className="news-chip news-chip--category"
                        data-category={post.category}
                      >
                        {NEWS_CATEGORY_LABELS[post.category]}
                      </span>
                    </td>
                    <td
                      className="news-td-status"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="news-table-actions">
                        <button
                          type="button"
                          aria-pressed={post.isRead}
                          aria-label={
                            post.isRead ? "Đánh dấu chưa đọc" : "Đánh dấu đã đọc"
                          }
                          title={post.isRead ? "Đã đọc" : "Đánh dấu đọc"}
                          className={`news-mini-btn ${post.isRead ? "is-active" : ""}`}
                          onClick={() => onToggleRead(post.id)}
                        >
                          <CheckCircle2 size={14} />
                        </button>
                        <button
                          type="button"
                          aria-pressed={post.isSaved}
                          aria-label={post.isSaved ? "Bỏ lưu tin" : "Lưu tin"}
                          title={post.isSaved ? "Đã lưu" : "Lưu"}
                          className={`news-mini-btn ${post.isSaved ? "is-active" : ""}`}
                          onClick={() => onToggleSaved(post.id)}
                        >
                          <Bookmark
                            size={14}
                            fill={post.isSaved ? "currentColor" : "none"}
                          />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
