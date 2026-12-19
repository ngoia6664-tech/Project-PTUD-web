import { pool } from "../db/pool";

// Gộp theo mã môn; các cột chữ lấy MIN cho gọn
export async function getCurriculumCoursesSummary(cohort: string) {
  const kq = await pool.query(
    // Môn trong chương trình của 1 khóa, gộp từ mọi sinh viên khóa đó đã nhập
    `SELECT course_code, cohort, MIN(course_name) AS course_name, MIN(credits) AS credits,
            MIN(block_name) AS block_name, bool_or(is_elective) AS is_elective,
            COUNT(DISTINCT user_id)::int AS student_count
     FROM curriculum_courses
     WHERE cohort = $1
     GROUP BY course_code, cohort ORDER BY MIN(block_name), course_code`,
    [cohort],
  );
  return kq.rows;
}
