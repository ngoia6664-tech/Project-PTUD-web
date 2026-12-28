"use client";

import { useEffect, useState } from "react";
import {
  Crosshair,
  Crown,
  RefreshCw,
  Swords,
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import AnimatedNumber from "@/components/ui/AnimatedNumber";
import { fetchGameStats, type GameStats } from "@/lib/gameApi";
import "@/components/ui/data-states-pixel.css";
import "@/components/dashboard/overview-pixel.css";
import "./battleground.css";

type LoadStatus = "loading" | "error" | "success";

// Thẻ hiển thị 4 trạng thái thống kê KMA Battle Royale: đang tải, lỗi, chưa có trận, có dữ liệu
export default function GameStatsCard() {
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [stats, setStats] = useState<GameStats | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function loadGameStats() {
      try {
        const data = await fetchGameStats(controller.signal);
        if (cancelled) return;
        setStats(data);
        setStatus("success");
      } catch {
        if (cancelled || controller.signal.aborted) return;
        setStats(null);
        setStatus("error");
      }
    }

    loadGameStats();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [reloadTick]);

  // Thử gọi lại API khi người chơi bấm nút "Thử lại"
  function handleRetry() {
    setStatus("loading");
    setReloadTick((prev) => prev + 1);
  }

  const isEmpty = status === "success" && stats !== null && stats.matchesPlayed === 0;
  const hasData = status === "success" && stats !== null && stats.matchesPlayed > 0;

  const badgeText =
    status === "loading"
      ? "Đang tải"
      : status === "error"
        ? "Gián đoạn"
        : isEmpty
          ? "Tân binh"
          : "Thành tích";

  const badgeClass =
    status === "error"
      ? "ov-badge bg-badge--error"
      : status === "loading"
        ? "ov-badge bg-badge--muted"
        : "ov-badge";

  const winRate =
    hasData && stats.matchesPlayed > 0
      ? Math.round((stats.wins / stats.matchesPlayed) * 100)
      : 0;

  return (
    <section
      className="bg-stats-section"
      aria-labelledby="bg-stats-heading"
      aria-busy={status === "loading"}
    >
      <div
        className={`ov-box bg-stats-shell${
          status === "error" ? " bg-stats-shell--error" : ""
        }`}
      >
        <div className="ov-panel-head bg-stats-head">
          <h2 id="bg-stats-heading" className="ov-panel-title">
            Thống kê Battle Royale
          </h2>
          <span className={badgeClass}>{badgeText}</span>
        </div>

        {/* Trạng thái 1: Đang tải — khung skeleton trùng khớp bố cục 6 ô để không nhảy trang */}
        {status === "loading" && (
          <div
            className="bg-stats-bento"
            role="status"
            aria-label="Đang tải thống kê Battle Royale"
          >
            <div className="ov-stat-card bg-stat-tile bg-kd-tile bg-skel-tile">
              <span className="bg-skel-bar bg-skel-bar--label" aria-hidden="true" />
              <span className="bg-skel-bar bg-skel-bar--kd" aria-hidden="true" />
              <span className="bg-skel-bar bg-skel-bar--sub" aria-hidden="true" />
            </div>

            <div className="ov-stat-card bg-stat-tile bg-rank-tile bg-skel-tile">
              <span className="bg-skel-bar bg-skel-bar--label" aria-hidden="true" />
              <span className="bg-skel-bar bg-skel-bar--rank" aria-hidden="true" />
              <span className="bg-skel-bar bg-skel-bar--sub" aria-hidden="true" />
            </div>

            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="ov-stat-card bg-stat-tile bg-metric-tile bg-skel-tile"
              >
                <span className="bg-skel-bar bg-skel-bar--label" aria-hidden="true" />
                <span className="bg-skel-bar bg-skel-bar--val" aria-hidden="true" />
                <span className="bg-skel-bar bg-skel-bar--sub" aria-hidden="true" />
              </div>
            ))}
          </div>
        )}

        {/* Trạng thái 2: Lỗi — thông báo thân thiện và nút Thử lại, không làm vỡ trang */}
        {status === "error" && (
          <div className="bg-state-body bg-state-body--error" role="alert">
            <div className="bg-foxy-stage" aria-hidden="true">
              <span className="kma-sx-art">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/foxy/frames/code/01.webp"
                  alt=""
                  loading="eager"
                  decoding="async"
                  draggable={false}
                />
                <span className="kma-sx-bubble">!</span>
              </span>
            </div>
            <h3 className="bg-state-title">Chưa tải được thống kê lúc này</h3>
            <p className="bg-state-desc">
              Kết nối máy chủ đang tạm gián đoạn. Bạn vẫn có thể bấm Chơi ngay
              hoặc thử tải lại sau giây lát.
            </p>
            <button
              type="button"
              className="ov-btn ov-btn--ghost bg-retry-btn"
              onClick={handleRetry}
            >
              <RefreshCw size={15} strokeWidth={2.4} aria-hidden="true" />
              Thử lại
            </button>
          </div>
        )}

        {/* Trạng thái 3: Chưa có trận nào — không hiện bảng toàn số 0, hiện lời mời kèm Foxy */}
        {isEmpty && (
          <div className="bg-state-body" role="status">
            <div className="bg-foxy-stage" aria-hidden="true">
              <span className="kma-sx-art">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/foxy/frames/stand-read/01.webp"
                  alt=""
                  loading="eager"
                  decoding="async"
                  draggable={false}
                />
              </span>
            </div>
            <h3 className="bg-state-title">Chưa có trận nào, vào chơi ngay</h3>
            <p className="bg-state-desc">
              Foxy đang chờ bạn mở màn trận KMA Battle Royale đầu tiên để ghi
              nhận thứ hạng, sát thương và chỉ số K/D.
            </p>
          </div>
        )}

        {/* Trạng thái 4: Có dữ liệu — 6 chỉ số, K/D nổi bật nhất */}
        {hasData && (
          <div className="bg-stats-bento">
            <article className="ov-stat-card bg-stat-tile bg-kd-tile bg-tile-enter">
              <span className="ov-stat-tag">CHỈ SỐ CHÍNH</span>
              <span className="ov-stat-head">
                <span className="bg-ico bg-ico--kd" aria-hidden="true">
                  <Crosshair size={15} strokeWidth={2.5} />
                </span>
                K/D
              </span>
              <div className="bg-kd-value">
                <AnimatedNumber value={stats.kd} decimals={2} />
              </div>
              <span className="ov-stat-sub">
                {stats.kills.toLocaleString("vi-VN")} kill ·{" "}
                {stats.deaths.toLocaleString("vi-VN")} trận thua
              </span>
            </article>

            <article className="ov-stat-card bg-stat-tile bg-rank-tile bg-tile-enter">
              <span className="ov-stat-head">
                <span className="bg-ico bg-ico--gold" aria-hidden="true">
                  <Crown size={14} strokeWidth={2.5} />
                </span>
                Hạng cao nhất
              </span>
              <div className="ov-stat-val">
                {stats.bestPlacement !== null ? (
                  <AnimatedNumber value={stats.bestPlacement} prefix="#" />
                ) : (
                  "—"
                )}
              </div>
              <span className="ov-stat-sub">
                {stats.bestPlacement === 1
                  ? "Quán quân đấu trường"
                  : "Thứ hạng tốt nhất"}
              </span>
            </article>

            <article className="ov-stat-card bg-stat-tile bg-metric-tile bg-tile-enter">
              <span className="ov-stat-head">
                <span className="bg-ico" aria-hidden="true">
                  <Swords size={13} strokeWidth={2.5} />
                </span>
                Số trận
              </span>
              <div className="ov-stat-val">
                <AnimatedNumber value={stats.matchesPlayed} locale />
              </div>
              <span className="ov-stat-sub">Trận đã hoàn thành</span>
            </article>

            <article className="ov-stat-card bg-stat-tile bg-metric-tile bg-tile-enter">
              <span className="ov-stat-head">
                <span className="bg-ico bg-ico--gold" aria-hidden="true">
                  <Trophy size={13} strokeWidth={2.5} />
                </span>
                Thắng
              </span>
              <div className="ov-stat-val">
                <AnimatedNumber value={stats.wins} locale />
              </div>
              <span className="ov-stat-sub">Tỷ lệ thắng {winRate}%</span>
            </article>

            <article className="ov-stat-card bg-stat-tile bg-metric-tile bg-kill-tile bg-tile-enter">
              <span className="ov-stat-head">
                <span className="bg-ico bg-ico--kill" aria-hidden="true">
                  <Target size={13} strokeWidth={2.5} />
                </span>
                Kill
              </span>
              <div className="ov-stat-val">
                <AnimatedNumber value={stats.kills} locale />
              </div>
              <span className="ov-stat-sub">Tổng lượt hạ gục</span>
            </article>

            <article className="ov-stat-card bg-stat-tile bg-metric-tile bg-tile-enter">
              <span className="ov-stat-head">
                <span className="bg-ico" aria-hidden="true">
                  <Zap size={13} strokeWidth={2.5} />
                </span>
                Sát thương
              </span>
              <div className="ov-stat-val">
                <AnimatedNumber value={stats.totalDamage} locale />
              </div>
              <span className="ov-stat-sub">Tổng sát thương</span>
            </article>
          </div>
        )}
      </div>

      {/* Chú thích nhỏ giải thích công thức K/D bên dưới thẻ (giữ chỗ khi đang tải để không nhảy bố cục) */}
      {status === "loading" && (
        <div className="bg-kd-note bg-kd-note--skel" aria-hidden="true">
          <span className="bg-skel-bar bg-skel-bar--note" />
        </div>
      )}
      {hasData && (
        <p className="bg-kd-note">K/D = số kill chia số trận thua</p>
      )}
    </section>
  );
}
