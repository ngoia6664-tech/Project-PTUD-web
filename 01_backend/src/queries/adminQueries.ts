import { pool } from "../db/pool";
export async function getUsers(
  role?: string,
  status?: string,
  search?: string,
) {
  let sql = /*sql*/ `SELECT id, email,full_name,role,status, created_at FROM users`;
  let values: unknown[] = [];
  try {
    if (role) {
      values.push(role);
      if (values.length === 1) {
        sql += /*sql*/ ` WHERE role =$${values.length}`;
      } else {
        sql += /*sql*/ ` AND role =$${values.length}`;
      }
    }
    if (status) {
      values.push(status);
      if (values.length === 1) {
        sql += /*sql*/ ` WHERE status =$${values.length}`;
      } else {
        sql += /*sql*/ ` AND status =$${values.length}`;
      }
    }
    if (search) {
      values.push(`%${search}%`);
      if (values.length === 1) {
        sql += /*sql*/ ` WHERE (email ILIKE $${values.length} OR full_name ILIKE $${values.length})`;
      } else {
        sql += /*sql*/ ` AND (email ILIKE $${values.length} OR full_name ILIKE $${values.length})`;
      }
    }
    sql += ` ORDER BY id`;
    const users = await pool.query(sql, values);
    return users.rows;
  } catch (err) {
    throw err;
  }
}
export async function updateStatusUser(userId: number, status: string) {
  try {
    const user = await pool.query(
      /*sql*/ `
        UPDATE users SET status = $1 WHERE id =$2 RETURNING id , full_name , email , status
      `,
      [status, userId],
    );
    return user.rows[0];
  } catch (error) {
    throw error;
  }
}
