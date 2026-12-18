import { pool } from "../db/pool";

// Các lớp có ít nhất 1 sinh viên đã nhập lịch (chỉ số liệu gộp, không lộ thông tin cá nhân)
export async function getScheduleClasses() {
  const kq = await pool.query(
    `SELECT u.class_name, COUNT(DISTINCT cs.user_id)::int AS students_imported
     FROM class_schedules cs JOIN users u ON u.id = cs.user_id
     GROUP BY u.class_name ORDER BY u.class_name`,
  );
  return kq.rows;
}

// Gộp các buổi giống nhau của sinh viên trong một lớp, đếm số sinh viên có buổi đó
export async function getScheduleByClass(className: string) {
  const kq = await pool.query(
    `SELECT cs.subject_name, cs.subject_code, cs.weekday, cs.start_period, cs.end_period, cs.room,
            to_char(cs.start_date, 'YYYY-MM-DD') AS start_date,
            to_char(cs.end_date, 'YYYY-MM-DD') AS end_date,
            COUNT(DISTINCT cs.user_id)::int AS student_count
     FROM class_schedules cs JOIN users u ON u.id = cs.user_id
     WHERE u.class_name = $1
     GROUP BY cs.subject_name, cs.subject_code, cs.weekday, cs.start_period, cs.end_period,
              cs.room, cs.start_date, cs.end_date
     ORDER BY cs.weekday, cs.start_period, cs.start_date`,
    [className],
  );
  return kq.rows;
}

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
