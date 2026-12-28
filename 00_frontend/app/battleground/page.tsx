import type { Metadata } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import Link from "next/link";
import { ArrowLeft, ExternalLink, Swords } from "lucide-react";
import "@/components/dashboard/dashboard.css";
import "@/components/dashboard/pixel-tokens.css";
import "@/components/dashboard/pixel-details.css";
import "@/components/dashboard/overview-pixel.css";
import "@/components/battleground/battleground.css";
import BattlegroundThemeControl from "@/components/battleground/BattlegroundThemeControl";
import GameStatsCard from "@/components/battleground/GameStatsCard";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-dash-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: "KMA Battle Royale — KMA Overall",
  description:
    "Thống kê cá nhân và cổng tham gia đấu trường KMA Battle Royale.",
};

// Kiểm tra URL game hợp lệ (chỉ nhận http/https); thiếu biến môi trường thì trả về null để ẩn nút
function resolveGameUrl(raw?: string): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? parsed.href
      : null;
  } catch {
    return null;
  }
}

export default function BattlegroundPage() {
  const gameUrl = resolveGameUrl(process.env.NEXT_PUBLIC_GAME_URL);

  return (
    <div className={`dash-root bg-page ${beVietnamPro.variable}`} lang="vi">
      <main className="bg-container">
        <div className="bg-toolbar">
          <Link
            href="/dashboard"
            className="ov-btn ov-btn--ghost bg-back-btn"
          >
            <ArrowLeft size={16} strokeWidth={2.5} aria-hidden="true" />
            Quay lại Dashboard sinh viên
          </Link>
          <BattlegroundThemeControl />
        </div>

        <header className="ov-arena bg-hero">
          <div className="bg-hero-main">
            <div className="bg-hero-emblem" aria-hidden="true">
              <Swords size={28} strokeWidth={2.4} />
            </div>
            <div className="bg-hero-copy">
              <span className="bg-hero-eyebrow">Đấu trường KMA</span>
              <h1 className="bg-hero-title">KMA Battle Royale</h1>
              <p className="bg-hero-sub">
                Theo dõi thành tích cá nhân, chỉ số K/D và sẵn sàng bước vào
                vòng bo cùng sinh viên Học viện.
              </p>
            </div>
          </div>

          {gameUrl && (
            <a
              href={gameUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ov-arena-cta bg-play-cta"
            >
              Chơi ngay
              <ExternalLink size={16} strokeWidth={2.6} aria-hidden="true" />
            </a>
          )}
        </header>

        <GameStatsCard />
      </main>
    </div>
  );
}
