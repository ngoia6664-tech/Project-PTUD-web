"use client";

import { Bookmark, ExternalLink } from "lucide-react";
import { DOCUMENT_CATEGORIES, type LibraryDocument } from "@/lib/libraryApi";

interface LibraryCardProps {
  doc: LibraryDocument;
  saved: boolean;
  saveDisabled: boolean;
  busy: boolean;
  own: boolean;
  onSave: (doc: LibraryDocument) => void;
  onEdit: (doc: LibraryDocument) => void;
  onDelete: (doc: LibraryDocument) => void;
}

const STATUS_LABEL = { pending: "Chờ duyệt", approved: "Đã duyệt", rejected: "Bị từ chối" };

export default function LibraryCard({ doc, saved, saveDisabled, busy, own, onSave, onEdit, onDelete }: LibraryCardProps) {
  const date = doc.createdAt ? new Date(doc.createdAt) : null;
  return (
    <article className="library-card">
      <div className="library-card-meta">
        <span className="library-chip">{DOCUMENT_CATEGORIES[doc.category] ?? "Khác"}</span>
        {own && <span className="library-chip">{STATUS_LABEL[doc.status]}</span>}
      </div>
      <h3 className="library-card-title">{doc.title}</h3>
      {doc.description && <p className="library-card-description">{doc.description}</p>}
      {date && Number.isFinite(date.getTime()) && <p className="library-muted">Đăng ngày {date.toLocaleDateString("vi-VN")}</p>}
      {own && doc.status === "rejected" && doc.rejectReason && <p className="library-muted">Lý do từ chối: {doc.rejectReason}</p>}
      {own && doc.status === "pending" && <p className="library-muted">Tài liệu chờ duyệt chưa thể sửa hoặc xóa.</p>}
      <div className="library-card-actions">
        <button type="button" className={`library-button${saved ? " is-selected" : ""}`}
          disabled={busy || saveDisabled || doc.status !== "approved"} aria-pressed={saved} onClick={() => onSave(doc)}>
          <Bookmark size={16} aria-hidden="true" />{saved ? "Đã lưu" : "Lưu"}
        </button>
        {doc.url ? <a className="library-button" href={doc.url} target="_blank" rel="noopener noreferrer">
          Mở tài liệu <ExternalLink size={16} aria-hidden="true" />
        </a> : <span className="library-muted">Liên kết tài liệu không hợp lệ.</span>}
        {own && <>
          <button type="button" className="library-button" disabled={busy || doc.status === "pending"} onClick={() => onEdit(doc)}>Sửa</button>
          <button type="button" className="library-button" disabled={busy || doc.status === "pending"} onClick={() => onDelete(doc)}>Xóa</button>
        </>}
      </div>
    </article>
  );
}
