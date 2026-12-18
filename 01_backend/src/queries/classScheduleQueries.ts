import type { PoolClient } from "pg";
import { pool } from "../db/pool";
import type { ClassSession } from "../services/scheduleParser";

// Thay lịch của user trong khoảng ngày của lịch mới: xóa cũ rồi chèn mới trong MỘT transaction
// (lỗi giữa chừng thì ROLLBACK, lịch cũ vẫn còn nguyên).
// Truyền `outer` khi đã có transaction sẵn (BEGIN/COMMIT do nơi gọi lo).
export async function replaceClassSchedules(userId: number, sessions: ClassSession[], outer?: PoolClient) {
  const client = outer ?? (await pool.connect());
  try {
    if (!outer) await client.query("BEGIN");
    // Chỉ xóa buổi cũ giao với khoảng ngày của lịch mới; lịch kỳ khác (vd kỳ sau) giữ nguyên
    const from = sessions.reduce((m, s) => (s.startDate < m ? s.startDate : m), sessions[0].startDate);
    const to = sessions.reduce((m, s) => (s.endDate > m ? s.endDate : m), sessions[0].endDate);
    await client.query(
      "DELETE FROM class_schedules WHERE user_id = $1 AND start_date <= $3 AND end_date >= $2",
      [userId, from, to],
    );

    // Chèn nhiều dòng bằng 1 câu INSERT. Mỗi buổi có 10 giá trị nên buổi thứ i
    // dùng placeholder từ $(i*10+1) đến $(i*10+10).
    const COLS = 10;
    const params: unknown[] = [];
    const placeholders = sessions.map((s, i) => {
      const base = i * COLS;
      params.push(
        userId, s.subjectName, s.subjectCode, s.weekday, s.startPeriod,
        s.endPeriod, s.room, s.teacher, s.startDate, s.endDate,
      );
      const p = Array.from({ length: COLS }, (_, k) => "$" + (base + k + 1));
      return "(" + p.join(", ") + ")";
    });
    await client.query(
      `INSERT INTO class_schedules
         (user_id, subject_name, subject_code, weekday, start_period, end_period, room, teacher, start_date, end_date)
       VALUES ${placeholders.join(", ")}`,
      params,
    );
    if (!outer) await client.query("COMMIT");
  } catch (error) {
    // ROLLBACK lỗi (vd mất kết nối) thì bỏ qua, để ném ra lỗi gốc
    if (!outer) await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    if (!outer) client.release();
  }
}

// Lấy lịch của user; from/to (YYYY-MM-DD) tùy chọn: chỉ lấy buổi giao với khoảng đó
export async function getClassSchedules(userId: number, from?: string, to?: string) {
  const params: unknown[] = [userId];
  let where = "WHERE user_id = $1";
  if (to) {
    params.push(to);
    where += ` AND start_date <= $${params.length}`;
  }
  if (from) {
    params.push(from);
    where += ` AND end_date >= $${params.length}`;
  }
  const kq = await pool.query(
    `SELECT id, subject_name, subject_code, weekday, start_period, end_period, room, teacher,
            to_char(start_date, 'YYYY-MM-DD') AS start_date,
            to_char(end_date, 'YYYY-MM-DD') AS end_date
     FROM class_schedules ${where}
     ORDER BY weekday, start_period, class_schedules.start_date`,
    params,
  );
  return kq.rows;
}

// Có from/to thì chỉ xóa buổi nằm trong khoảng đó (xóa một kỳ), không có thì xóa hết
export async function deleteClassSchedules(userId: number, from?: string, to?: string) {
  const kq = from && to
    ? await pool.query(
        "DELETE FROM class_schedules WHERE user_id = $1 AND start_date >= $2 AND end_date <= $3",
        [userId, from, to],
      )
    : await pool.query("DELETE FROM class_schedules WHERE user_id = $1", [userId]);
  return kq.rowCount ?? 0;
}

// Đếm buổi nhập tay (bảng schedule) trùng với lịch trường: cùng thứ, tiết giao nhau, khoảng ngày giao nhau
export async function countManualOverlaps(userId: number) {
  const kq = await pool.query(
    `SELECT count(DISTINCT s.id)::int AS n
     FROM schedule s JOIN class_schedules c ON c.user_id = s.user_id
     WHERE s.user_id = $1 AND s.day_of_week = c.weekday
       AND s.start_period <= c.end_period AND s.end_period >= c.start_period
       AND s.valid_from <= c.end_date AND s.valid_to >= c.start_date`,
    [userId],
  );
  return kq.rows[0].n as number;
}
