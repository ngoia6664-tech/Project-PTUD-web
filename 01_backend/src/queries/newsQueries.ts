import { pool } from "../db/pool";
export async function getNewsById(id: number) {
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
export async function getNewsList(category?: string, limit?: number) {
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
export async function saveNewsState(
  user_id: number,
  news_id: number,
  property: "saved" | "marked",
  value: boolean,
) {
  if (property !== "saved" && property !== "marked") {
    throw new Error("property không hợp lệ");
  }
  try {
    const kq = await pool.query(
      /*sql*/ `
    INSERT INTO saved_marked_news(user_id, news_id ,${property}) VALUES ($1,$2,$3) ON CONFLICT (user_id,news_id)
    DO UPDATE SET
    ${property} = EXCLUDED.${property}
    RETURNING news_id ,saved ,marked`,
      [user_id, news_id, value],
    );
    return kq.rows[0];
  } catch (err: any) {
    throw err;
  }
}
export async function getNewsState(user_id: number) {
  try {
    const newsSate = await pool.query(
      /*sql*/ `
        SELECT news_id, saved, marked FROM saved_marked_news WHERE user_id =$1     
      `,
      [user_id],
    );
    return newsSate.rows;
  } catch (err: any) {
    throw err;
  }
}
