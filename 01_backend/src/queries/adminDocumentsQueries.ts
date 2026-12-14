import { pool } from "../db/pool";
// lấy tài liệu lấy tất cả các status
export async function getDocumentsAdmin(
  userId?: number,
  category?: "it" | "security" | "electronics" | "general" | "other",
  status?: "pending" | "approved" | "rejected",
  search?: string,
) {
  let sql = /* sql */ `SELECT *from documents`;
  const values: unknown[] = [];
  try {
    if (userId) {
      values.push(userId);
      if (values.length === 1) sql += ` WHERE user_id =$${values.length}`;
      else sql += ` AND user_id =$${values.length}`;
    }
    if (category) {
      values.push(category);
      if (values.length === 1) sql += ` WHERE category =$${values.length}`;
      else sql += ` AND category =$${values.length}`;
    }
    if (status) {
      values.push(status);
      if (values.length === 1) sql += ` WHERE status =$${values.length}`;
      else sql += ` AND status =$${values.length}`;
    }
    if (search) {
      values.push(`%${search}%`);
      if (values.length === 1) sql += ` WHERE title ILIKE $${values.length}`;
      else sql += ` AND title ILIKE $${values.length}`;
    }
    sql += ` ORDER BY id`;
    const documents = await pool.query(sql, values);
    return documents.rows;
  } catch (error) {
    throw error;
  }
}
// duyệt ở trạng thái chờ , và từ chối kèm lí do
export async function verifyDocumentsAdmin(
  id: number,
  status: "approved" | "rejected" | "pending",
  reject_reason?: string,
) {
  const values: unknown[] = [];
  values.push(status);
  let sql = /*sql*/ ` UPDATE documents set status = $${values.length}`;
  if (status === "rejected") {
    values.push(reject_reason);
    sql += `, reject_reason =$${values.length} WHERE status = 'pending'`;
  }
  values.push(id);
  if (status === "pending") {
    sql += `, reject_reason = NULL WHERE status <> 'pending'`;
  }
  if (status === "approved") {
    sql += ` WHERE status = 'pending'`;
  }
  sql += ` and id =$${values.length} RETURNING *`;
  try {
    const verify = await pool.query(sql, values);
    return verify.rows[0];
  } catch (error) {
    throw error;
  }
}
