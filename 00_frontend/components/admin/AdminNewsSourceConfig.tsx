"use client";

import { useRef, useState } from "react";
import { RefreshCw, Rss } from "lucide-react";
import { ApiError } from "@/lib/api";
import { syncAdminNews, type NewsSyncResult } from "@/lib/adminApi";

const SOURCES = [
  { name: "Thông báo khảo thí", domain: "ktdbcl.actvn.edu.vn", category: "Học vụ" },
  { name: "Lịch thi", domain: "ktdbcl", category: "Học vụ" },
  { name: "Tin ACT", domain: "actvn.edu.vn", category: "Sự kiện" },
  { name: "Tuyển dụng", domain: "actvn.edu.vn", category: "Thông báo" },
];

interface AdminNewsSourceConfigProps {
  onSynced: () => void;
}

export default function AdminNewsSourceConfig({ onSynced }: AdminNewsSourceConfigProps) {
  const [isSyncing, setIsSyncing] = useState(false);
  const syncingRef = useRef(false);
  const [result, setResult] = useState<NewsSyncResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSync() {
    if (syncingRef.current) return;
    syncingRef.current = true;
    setIsSyncing(true);
    setResult(null);
    setError(null);
    try {
      setResult(await syncAdminNews());
      onSynced();
    } catch (err: unknown) {
      setError(err instanceof ApiError && err.status === 409
        ? "Đang có một lần đồng bộ khác chạy, đợi khoảng 1 phút rồi thử lại."
        : err instanceof Error ? err.message : "Không thể đồng bộ tin tức.");
    } finally {
      syncingRef.current = false;
      setIsSyncing(false);
    }
  }

  return (
    <section className="admin-card admin-stack">
      <div className="admin-card-head">
        <h2 className="admin-card-title">
          <Rss size={16} className="admin-card-icon" aria-hidden="true" />
          Nguồn tin
        </h2>
        <button type="button" className="admin-btn admin-btn--primary" onClick={handleSync} disabled={isSyncing}>
          <RefreshCw size={14} aria-hidden="true" />
          {isSyncing ? "Đang đồng bộ…" : "Đồng bộ tin ngay"}
        </button>
      </div>

      <p className="admin-subtext">Mỗi nguồn lấy tối đa 10 tin mới nhất; chỉ admin bấm đồng bộ, hệ thống không tự kéo.</p>

      <div className="admin-feed-list">
        {SOURCES.map((source) => (
          <div key={source.name} className="admin-subcard">
            <strong>{source.name}</strong>
            <span className="admin-subtext">{source.domain} · {source.category}</span>
          </div>
        ))}
      </div>

      {isSyncing && <p role="status">Đang đồng bộ, khoảng 40–50 giây…</p>}
      {error && <div className="admin-toast" role="alert">{error}</div>}
      {result && (
        <div className="admin-note-banner">
          <div>
            <p role="status">Thêm mới {result.inserted} · Cập nhật {result.updated} · Bỏ qua {result.skipped}</p>
            {result.failed.length > 0 && (
              <ul>
                {result.failed.map((failure, index) => <li key={index}>{failure.source}: {failure.reason}</li>)}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
