import type { PoolClient } from "pg";
import { pool } from "../db/pool";
import type { CurriculumCourse } from "../services/curriculumParser";

// Thay toàn bộ chương trình đào tạo của user: xóa cũ rồi chèn mới trong MỘT transaction
// Truyền `outer` khi đã có transaction sẵn (BEGIN/COMMIT do nơi gọi lo).
export async function replaceCurriculumCourses(userId: number, cohort: string, courses: CurriculumCourse[], outer?: PoolClient) {
  const client = outer ?? (await pool.connect());
  try {
    if (!outer) await client.query("BEGIN");
    await client.query("DELETE FROM curriculum_courses WHERE user_id = $1", [userId]);

    // Mỗi môn có 8 giá trị nên môn thứ i dùng placeholder từ $(i*8+1) đến $(i*8+8)
    const COLS = 8;
    const params: unknown[] = [];
    const placeholders = courses.map((c, i) => {
      const base = i * COLS;
      params.push(userId, c.blockName, c.courseCode, c.courseName, c.credits, c.isElective, c.semester, cohort);
      const p = Array.from({ length: COLS }, (_, k) => "$" + (base + k + 1));
      return "(" + p.join(", ") + ")";
    });
    await client.query(
      `INSERT INTO curriculum_courses
         (user_id, block_name, course_code, course_name, credits, is_elective, semester, cohort)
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

// Giữ thứ tự id = thứ tự môn trên trang qldt
export async function getCurriculumCourses(userId: number) {
  const kq = await pool.query(
    `SELECT id, block_name, course_code, course_name, credits, is_elective, semester, cohort
     FROM curriculum_courses WHERE user_id = $1 ORDER BY id`,
    [userId],
  );
  return kq.rows;
}

// Chương trình của user đã tải trong `days` ngày gần đây chưa (để bỏ qua lần tải lại khi đăng nhập qldt)
export async function hasRecentCurriculum(userId: number, days: number) {
  const kq = await pool.query(
    "SELECT 1 FROM curriculum_courses WHERE user_id = $1 AND imported_at > now() - make_interval(days => $2) LIMIT 1",
    [userId, days],
  );
  return (kq.rowCount ?? 0) > 0;
}
