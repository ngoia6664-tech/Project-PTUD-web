import { pool } from "../db/pool";
export async function getIdNews(id: number) {
  try {
    const kq = await pool.query(
      /*sql */ `
        SELECT  title, summary , content , category , image_url, published_at  FROM news WHERE id =($1)
        `,
      [id],
    );
    return kq.rows[0];
  } catch (err) {
    throw err;
  }
}
export async function getListNews(category?: string, limit?: number) {
  let Values: (string | number)[] = []; // khai báo giá trị phần tử thuộc kiểu string hoặc number
  let sql = /*sql */ `
        SELECT  title, summary , id , category , image_url, published_at FROM news`;
  // kiểm tra thể loại xem có không
  if (category) {
    Values.push(category);
    sql += /*sql */ ` WHERE category =$${Values.length}`;
  }
  sql += /*sql */ ` ORDER BY published_at DESC`; // Sắp xếp theo thời gian mới nhất
  if (limit) {
    Values.push(limit);
    sql += /*sql */ ` LIMIT $${Values.length}`;
  }
  const kq = await pool.query(sql, Values);
  return kq.rows;
}
