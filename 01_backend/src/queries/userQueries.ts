import type { PoolClient } from "pg";
import { pool } from "../db/pool";
type NewUser = {
  student_code: string;
  full_name: string;
  email: string;
  password_hash: string;
  major: string;
  class_name: string;
  admission_year: number;
};
export async function findUserByEmail(email: string) {
  const kq = await pool.query(
    /* sql */ `SELECT id, email,full_name, password_hash, status, role, auth_provider FROM users WHERE email = $1`,
    [email],
  );
  return kq.rows[0]; // không có user thì trả về undefined
}
export async function findUserById(Id: number) {
  const kq = await pool.query(
    /* sql */ `SELECT id, student_code, full_name, email, phone, major, class_name, admission_year, role , status,
                      auth_provider, last_synced_at, last_sync_status FROM users WHERE id = $1`,
    [Id],
  );
  return kq.rows[0];
}
// Chỉ dùng khi đổi mật khẩu: lấy hash để so sánh (không trả hash ra ngoài)
export async function findPasswordHashById(id: number) {
  const kq = await pool.query(
    /* sql */ `SELECT password_hash FROM users WHERE id = $1`,
    [id],
  );
  return kq.rows[0]?.password_hash as string | undefined;
}
// Chỉ sửa họ tên + số điện thoại, trả lại user cùng dạng /me
export async function updateProfileById(
  id: number,
  fullName: string,
  phone: string | null,
) {
  const kq = await pool.query(
    /* sql */ `UPDATE users SET full_name = $2, phone = $3 WHERE id = $1
             RETURNING id, student_code, full_name, email, phone, major, class_name, admission_year, role, status`,
    [id, fullName, phone],
  );
  return kq.rows[0];
}
export async function updatePasswordHashById(id: number, passwordHash: string) {
  await pool.query(
    /* sql */ `UPDATE users SET password_hash = $2 WHERE id = $1`,
    [id, passwordHash],
  );
}
export async function createUser(u: NewUser) {
  try {
    const kq = await pool.query(
      /*sql */ `
            insert into users(student_code,full_name,email,password_hash,major,class_name,admission_year) values 
            ($1,$2,$3,$4,$5,$6,$7) RETURNING id, student_code, email
            `,
      [
        u.student_code,
        u.full_name,
        u.email,
        u.password_hash,
        u.major,
        u.class_name,
        u.admission_year,
      ],
    );
    return kq.rows[0];
  } catch (err) {
    throw err;
  }
}

// ---- Đăng nhập qua qldt ----
export async function findUserByStudentCode(studentCode: string) {
  const kq = await pool.query(
    /* sql */ `SELECT id, student_code, full_name, class_name, role, status, auth_provider FROM users WHERE student_code = $1`,
    [studentCode],
  );
  return kq.rows[0]; // không có thì undefined
}
export async function emailExists(email: string) {
  const kq = await pool.query(
    /* sql */ `SELECT 1 FROM users WHERE email = $1`,
    [email],
  );
  return (kq.rowCount ?? 0) > 0;
}
// role/status/auth_provider đặt cứng trong SQL, không nhận từ bên ngoài
export async function createQldtUser(u: NewUser) {
  const kq = await pool.query(
    /* sql */ `INSERT INTO users (student_code, full_name, email, password_hash, major, class_name, admission_year, role, status, auth_provider)
             VALUES ($1, $2, $3, $4, $5, $6, $7, 'student', 'active', 'qldt')
             RETURNING id, student_code, full_name, role`,
    [
      u.student_code,
      u.full_name,
      u.email,
      u.password_hash,
      u.major,
      u.class_name,
      u.admission_year,
    ],
  );
  return kq.rows[0];
}
// Cập nhật tên/lớp từ qldt; giá trị rỗng/null thì giữ nguyên giá trị cũ
export async function updateQldtUserInfo(
  id: number,
  fullName: string | null,
  className: string | null,
) {
  const kq = await pool.query(
    /* sql */ `UPDATE users SET full_name = COALESCE(NULLIF($2, ''), full_name), class_name = COALESCE(NULLIF($3, ''), class_name)
             WHERE id = $1 RETURNING id, student_code, full_name, role`,
    [id, fullName, className],
  );
  return kq.rows[0];
}
// db: pool hoặc client đang trong transaction. touchTime=true thì ghi luôn last_synced_at = now()
export async function setSyncStatus(
  db: Pick<PoolClient, "query">,
  id: number,
  status: string,
  touchTime: boolean,
) {
  await db.query(
    /* sql */ `UPDATE users SET last_sync_status = $2, last_synced_at = CASE WHEN $3 THEN now() ELSE last_synced_at END WHERE id = $1`,
    [id, status, touchTime],
  );
}
