import { poolDang } from "../db/pool";
// lấy kda của user
export async function getPlayerStats(playerId: number) {
  const result = await poolDang.query(
    /* sql */ `
    SELECT
      COUNT(*)::int                             AS matches_played,
      COUNT(*) FILTER (WHERE mr.is_winner)::int AS wins,
      COALESCE(SUM(mr.kills), 0)::int           AS total_kills,
      COALESCE(SUM(mr.damage), 0)::int          AS total_damage,
      MIN(mr.placement)                         AS best_placement
    FROM match_records mr
    JOIN matches m ON m.id = mr.match_id
    WHERE mr.player_id = $1
      AND m.status = 'finished'`,
    // Nếu Đăng thêm cột user_id vào players: đổi thành
    //   FROM match_records mr JOIN players p ON p.id = mr.player_id ...
    //   WHERE p.user_id = $1
    [playerId],
  );
  return result.rows[0]; // luôn có đúng 1 dòng
}
