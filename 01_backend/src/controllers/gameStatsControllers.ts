import { Request, Response } from "express";
import { getPlayerStats } from "../queries/gameStatsQueries";

export async function getMyGameStats(req: Request, res: Response) {
  // id lấy từ token đăng nhập (verifyToken), KHÔNG nhận từ client,
  // để không ai xem trộm thống kê của người khác bằng cách đổi id
  const userID = res.locals.user.id;

  try {
    const stats = await getPlayerStats(userID);

    // Bảng của game không lưu số lần chết, nên ước lượng:
    // mỗi trận chết tối đa 1 lần, người thắng thì không chết
    const deaths = stats.matches_played - stats.wins;
    // Chưa chết lần nào thì lấy luôn số kill, tránh chia cho 0
    const kd = deaths > 0 ? stats.total_kills / deaths : stats.total_kills;

    return res.status(200).json({
      ok: true,
      stats: {
        matchesPlayed: stats.matches_played,
        wins: stats.wins,
        kills: stats.total_kills,
        deaths,
        kd: Math.round(kd * 100) / 100, // làm tròn 2 chữ số thập phân
        totalDamage: stats.total_damage,
        bestPlacement: stats.best_placement, // null nếu chưa chơi trận nào
      },
    });
  } catch (error: any) {
    console.log(error.message);
    return res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
