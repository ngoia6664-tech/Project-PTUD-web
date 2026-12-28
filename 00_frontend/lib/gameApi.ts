import { apiFetch } from "@/lib/api";

// Cấu trúc thống kê Battle Royale trả về từ GET /api/game/stats
export interface GameStats {
  matchesPlayed: number;
  wins: number;
  kills: number;
  deaths: number;
  kd: number;
  totalDamage: number;
  bestPlacement: number | null;
}

interface GameStatsApiResponse {
  ok?: boolean;
  message?: string;
  stats?: GameStats;
}

// Gọi API lấy thống kê Battle Royale của người chơi đang đăng nhập
export async function fetchGameStats(signal?: AbortSignal): Promise<GameStats> {
  const response = await apiFetch<GameStatsApiResponse>("/game/stats", {
    method: "GET",
    signal,
  });

  if (!response?.ok || !response.stats) {
    throw new Error(
      response?.message || "Không thể tải thống kê đấu trường. Vui lòng thử lại.",
    );
  }

  return response.stats;
}
