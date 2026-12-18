import { pool } from "../db/pool";

export interface NewClassNotice {
  class_name: string;
  subject_name: string;
  notice_type: string;
  notice_date: string;
  start_period: number | null;
  end_period: number | null;
  room: string | null;
  note: string | null;
}

// Cột trả về cho frontend (ngày đổi sang chuỗi YYYY-MM-DD để không lệch múi giờ)
const COLUMNS = `id, class_name, subject_name, notice_type,
  to_char(notice_date, 'YYYY-MM-DD') AS notice_date,
  start_period, end_period, room, note, created_at`;

// Admin: mới nhất trước, tối đa 200
export async function getAllClassNotices() {
  const kq = await pool.query(
    `SELECT ${COLUMNS} FROM class_notices ORDER BY created_at DESC, id DESC LIMIT 200`,
  );
  return kq.rows;
}

export async function insertClassNotice(adminId: number, n: NewClassNotice) {
  const kq = await pool.query(
    `INSERT INTO class_notices
       (created_by, class_name, subject_name, notice_type, notice_date, start_period, end_period, room, note)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING ${COLUMNS}`,
    [adminId, n.class_name, n.subject_name, n.notice_type, n.notice_date,
     n.start_period, n.end_period, n.room, n.note],
  );
  return kq.rows[0];
}

// Trả true nếu có xóa được 1 dòng
export async function deleteClassNotice(id: number) {
  const kq = await pool.query("DELETE FROM class_notices WHERE id = $1", [id]);
  return (kq.rowCount ?? 0) > 0;
}

// Sinh viên: lớp lấy từ bảng users theo userId (không tin client); chỉ thông báo từ hôm qua trở đi
export async function getNoticesForStudent(userId: number) {
  const kq = await pool.query(
    `SELECT n.id, n.class_name, n.subject_name, n.notice_type,
            to_char(n.notice_date, 'YYYY-MM-DD') AS notice_date,
            n.start_period, n.end_period, n.room, n.note, n.created_at
     FROM class_notices n JOIN users u ON u.class_name = n.class_name
     WHERE u.id = $1 AND n.notice_date >= CURRENT_DATE - 1
     ORDER BY n.notice_date, n.start_period NULLS FIRST, n.id`,
    [userId],
  );
  return kq.rows;
}
