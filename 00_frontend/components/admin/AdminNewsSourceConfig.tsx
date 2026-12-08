"use client";

import { useState } from "react";
import { Info, Plus, RefreshCw, Rss } from "lucide-react";
import KmaSelect from "@/components/ui/KmaSelect";
import type { NewsSourceConfig } from "@/lib/mock/admin";

/**
 * Tab Nguồn tin (/admin/news): danh sách nguồn (URL, chu kỳ kéo), thêm nguồn và "Kéo tin ngay".
 * Backend chưa có bộ kéo tin nên mọi thao tác chỉ là mô phỏng.
 */

interface AdminNewsSourceConfigProps {
  sources: NewsSourceConfig[];
  onToggleSource: (id: string) => void;
  onUpdateInterval: (id: string, minutes: number) => void;
  onAddSource: (name: string, url: string, intervalMinutes: number) => void;
  onTriggerCrawl: () => void;
  isCrawling: boolean;
}

const INTERVAL_OPTIONS = [
  { value: "30", label: "30 phút" },
  { value: "60", label: "60 phút" },
  { value: "120", label: "2 giờ" },
  { value: "180", label: "3 giờ" },
  { value: "360", label: "6 giờ" },
];

export default function AdminNewsSourceConfig({
  sources,
  onToggleSource,
  onUpdateInterval,
  onAddSource,
  onTriggerCrawl,
  isCrawling,
}: AdminNewsSourceConfigProps) {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [intervalMinutes, setIntervalMinutes] = useState("60");

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !url.trim()) return;
    onAddSource(name.trim(), url.trim(), Number(intervalMinutes));
    setName("");
    setUrl("");
    setIntervalMinutes("60");
  }

  return (
    <div className="admin-stack">
      <div className="admin-note-banner">
        <Info size={18} style={{ flex: "none", marginTop: 2 }} aria-hidden="true" />
        <span>
          <strong>Chưa có bộ kéo tin.</strong> Backend chưa có chức năng tự kéo tin từ nguồn ngoài; danh sách dưới
          đây chỉ là bản mẫu để thống nhất giao diện.
        </span>
      </div>

      <div className="admin-two-col">
        <section className="admin-card admin-stack" style={{ gap: 14 }}>
          <div className="admin-card-head" style={{ marginBottom: 0 }}>
            <h2 className="admin-card-title">
              <Rss size={16} className="admin-card-icon" aria-hidden="true" />
              Nguồn tin
            </h2>
            <button type="button" className="admin-btn admin-btn--sm" onClick={onTriggerCrawl} disabled={isCrawling}>
              <RefreshCw size={14} aria-hidden="true" />
              {isCrawling ? "Đang mô phỏng..." : "Kéo tin ngay"}
            </button>
          </div>

          <div className="admin-feed-list">
            {sources.map((src) => (
              <div key={src.id} className="admin-subcard">
                <div className="admin-subcard-row">
                  <strong style={{ fontSize: "0.86rem" }}>{src.name}</strong>
                  <button
                    type="button"
                    className={`admin-btn admin-btn--sm ${src.enabled ? "admin-btn--jade" : ""}`}
                    onClick={() => onToggleSource(src.id)}
                  >
                    {src.enabled ? "Đang bật" : "Đã tắt"}
                  </button>
                </div>

                <div className="admin-url-text">URL: {src.url}</div>

                <div className="admin-subcard-row">
                  <div className="admin-inline-label">
                    <span>Chu kỳ kéo:</span>
                    <KmaSelect
                      ariaLabel={`Chu kỳ kéo của ${src.name}`}
                      value={String(src.intervalMinutes)}
                      onChange={(v) => onUpdateInterval(src.id, Number(v))}
                      options={INTERVAL_OPTIONS}
                    />
                  </div>
                  <span className="admin-subtext admin-num">
                    Lần cuối: {new Date(src.lastSyncedAt).toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <form onSubmit={handleAdd} className="admin-card admin-stack" style={{ gap: 12 }}>
          <h2 className="admin-card-title">Thêm nguồn tin</h2>
          <label className="admin-field">
            <span className="admin-label">Tên nguồn *</span>
            <input
              type="text"
              className="admin-input"
              placeholder="VD: Khoa An toàn thông tin"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>

          <label className="admin-field">
            <span className="admin-label">URL nguồn tin *</span>
            <input
              type="url"
              className="admin-input"
              placeholder="https://actvn.edu.vn/..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              required
            />
          </label>

          <div className="admin-field">
            <span className="admin-label">Chu kỳ kéo</span>
            <KmaSelect
              ariaLabel="Chu kỳ kéo của nguồn mới"
              value={intervalMinutes}
              onChange={setIntervalMinutes}
              options={INTERVAL_OPTIONS}
            />
          </div>

          <div className="admin-actions admin-actions--end">
            <button type="submit" className="admin-btn">
              <Plus size={14} aria-hidden="true" />
              Lưu nguồn tin
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
