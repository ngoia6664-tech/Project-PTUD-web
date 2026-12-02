import { pool } from "../db/pool";
export async function getNews(id: number) {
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
