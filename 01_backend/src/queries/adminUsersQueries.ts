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
export async function updateUserStatus(
  userId: number,
  status: "active" | "locked" | "pending",
) {
  const values: unknown[] = [];
  values.push(status, userId);
  let sql = /*sql*/ `
        UPDATE users SET status = $1
      `;
  if (status === "active") {
    sql += /*sql*/ ` WHERE id = $2 AND status IN('locked' ,'pending') `;
  }
  if (status === "locked") {
    sql += /*sql*/ ` WHERE id = $2 AND status IN ('active') `;
  }
  if (status === "pending") {
    sql += /*sql*/ ` WHERE id = $2 AND status IN('locked' ,'active') `;
  }
  sql += `RETURNING id , full_name , email , status`;
  try {
    const user = await pool.query(sql, values);
    return user.rows[0];
  } catch (error) {
    throw error;
  }
}
export async function deleteUserRegister(id: number) {
  try {
    const user = await pool.query(
      /*sql */ `
      DELETE FROM users WHERE id =$1 AND status = 'pending'
      `,
      [id],
    );
    return user.rowCount;
  } catch (error) {
    throw error;
  }
}
