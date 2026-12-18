import { pool } from "../db/pool";
export async function getNewsById(id: number) {
  try {
    const kq = await pool.query(
      /*sql */ `
        SELECT  title, summary , content , category , image_url, published_at,
                source_name, source_url, attachment_url
        FROM news WHERE id =($1) AND is_visible = true AND is_deleted = false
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
        SELECT  title, summary , id , category , image_url, published_at,
                source_name, source_url, attachment_url
        FROM news WHERE is_visible = true AND is_deleted = false`; // tin admin đã ẩn/xóa thì sinh viên không thấy
  // kiểm tra thể loại xem có không
  if (category) {
    Values.push(category);
    sql += /*sql */ ` AND category =$${Values.length}`;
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
export interface NewsToSave {
  title: string;
  summary: string | null;
  content: string;
  category: string;
  publishedAt: Date;
  sourceName: string;
  sourceUrl: string;
  attachmentUrl: string | null;
}

// Lưu một tin: chưa có (theo source_url) thì thêm, có rồi thì cập nhật.
// Trả về true nếu là tin MỚI, false nếu cập nhật tin cũ,
// null nếu giữ nguyên vì admin đã sửa hoặc đã xóa tin đó (không ghi đè, không thêm lại).
export async function upsertNews(item: NewsToSave): Promise<boolean | null> {
  try {
    const kq = await pool.query(
      /*sql*/ `
      INSERT INTO news (title, summary, content, category, published_at, source_name, source_url, attachment_url)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT (source_url) DO UPDATE SET
        title = EXCLUDED.title,
        summary = EXCLUDED.summary,
        content = EXCLUDED.content,
        category = EXCLUDED.category,
        published_at = EXCLUDED.published_at,
        attachment_url = EXCLUDED.attachment_url, /*EXCLUDED sẽ cập nhật bản ghi mới để tránh xung đột nếu dùng insert thuần*/
        fetched_at = now()
      WHERE news.is_edited = false AND news.is_deleted = false /*tin admin đã sửa/xóa thì bỏ qua*/
      RETURNING (xmax = 0) AS inserted`,
      [
        item.title,
        item.summary,
        item.content,
        item.category,
        item.publishedAt,
        item.sourceName,
        item.sourceUrl,
        item.attachmentUrl,
      ],
    );
    // nhánh UPDATE bị WHERE chặn thì không có dòng trả về
    return kq.rows.length === 0 ? null : kq.rows[0].inserted;
  } catch (err) {
    throw err;
  }
}

// Danh sách tin cho admin: lấy cả tin đã ẩn (không lấy tin đã xóa), kèm is_visible, is_edited
export async function getAdminNewsList(limit: number) {
  const kq = await pool.query(
    /*sql*/ `
    SELECT id, title, category, published_at, source_name, source_url, is_visible, is_edited, fetched_at
    FROM news
    WHERE is_deleted = false
    ORDER BY published_at DESC
    LIMIT $1`,
    [limit],
  );
  return kq.rows;
}

// Ẩn/hiện một tin; trả undefined nếu không có tin với id này
export async function setNewsVisibility(id: number, isVisible: boolean) {
  const kq = await pool.query(
    /*sql*/ `
    UPDATE news SET is_visible = $2 WHERE id = $1
    RETURNING id, is_visible`,
    [id, isVisible],
  );
  return kq.rows[0];
}

// Một tin đầy đủ cho form sửa của admin (không lấy tin đã xóa)
export async function getAdminNewsById(id: number) {
  const kq = await pool.query(
    /*sql*/ `
    SELECT id, title, summary, content, category, published_at, source_name, source_url, attachment_url, is_edited
    FROM news WHERE id = $1 AND is_deleted = false`,
    [id],
  );
  return kq.rows[0];
}

export interface NewsEdit {
  title: string;
  summary: string | null;
  content: string;
  category: string;
}

// Admin sửa tin: đánh dấu is_edited để lần đồng bộ sau không ghi đè
export async function updateNews(id: number, edit: NewsEdit) {
  const kq = await pool.query(
    /*sql*/ `
    UPDATE news SET title = $2, summary = $3, content = $4, category = $5, is_edited = true
    WHERE id = $1 AND is_deleted = false
    RETURNING id, title, summary, content, category, is_edited`,
    [id, edit.title, edit.summary, edit.content, edit.category],
  );
  return kq.rows[0];
}

// Admin xóa tin (xóa mềm): giữ dòng trong DB để lần đồng bộ sau không thêm lại
export async function softDeleteNews(id: number) {
  const kq = await pool.query(
    /*sql*/ `
    UPDATE news SET is_deleted = true WHERE id = $1 AND is_deleted = false
    RETURNING id`,
    [id],
  );
  return kq.rows[0];
}
