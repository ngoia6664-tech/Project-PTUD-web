import { pool } from "../db/pool";
// ==== LÁY BÀI ====

// Lấy toàn bộ và lọc theo trường
// lấy tài liệu chỉ lấy status là approved
export async function getDocuments(
  category?: "it" | "security" | "electronics" | "general" | "other",
  search?: string,
) {
  let sql = /* sql */ `SELECT *from documents WHERE status = 'approved'`;
  const values: unknown[] = [];
  try {
    if (category) {
      values.push(category);
      sql += ` AND category =$${values.length}`;
    }
    if (search) {
      values.push(`%${search}%`);
      sql += ` AND title ILIKE $${values.length}`;
    }
    sql += ` ORDER BY id`;
    const documents = await pool.query(sql, values);
    return documents.rows;
  } catch (error) {
    throw error;
  }
}
// Lấy bài của của tôi và lọc theo status
export async function getMyDocuments(
  user_id: number,
  status?: "approved" | "rejected" | "pending" | undefined,
) {
  const values: unknown[] = [];
  values.push(user_id);
  let sql = /*sql */ `SELECT * FROM documents WHERE user_id = $${values.length} `;
  if (status !== undefined) {
    values.push(status);
    sql += `AND status =$${values.length}`;
  }
  sql += ` ORDER BY id DESC`;
  try {
    const listMyDocuments = await pool.query(sql, values);
    return listMyDocuments.rows;
  } catch (error) {
    throw error;
  }
}

// Thêm tài liệu
export async function postDocument(
  userId: number,
  body: {
    title: string;
    description?: string | null;
    url: string;
    category: "it" | "security" | "electronics" | "general" | "other";
  },
) {
  try {
    const document = await pool.query(
      /*sql */ `
            INSERT INTO documents(user_id , title , description , url , category) VALUES ($1,$2,$3,$4,$5) RETURNING*
            `,
      [userId, body.title, body.description, body.url, body.category],
    );
    return document.rows[0];
  } catch (error) {
    throw error;
  }
}
export async function updateDocument(
  id: number,
  user_id: number,
  body: {
    title?: string;
    description?: string;
    url?: string;
    category?: "it" | "security" | "electronics" | "general" | "other";
  },
) {
  const values: unknown[] = [];
  try {
    const sets: string[] = [];
    if (body.title) {
      values.push(body.title);
      sets.push(`title = $${values.length}`);
    }
    if (body.description) {
      values.push(body.description);
      sets.push(`description = $${values.length}`);
    }
    if (body.url) {
      values.push(body.url);
      sets.push(`url = $${values.length}`);
    }
    if (body.category) {
      values.push(body.category);
      sets.push(`category = $${values.length}`);
    }
    sets.push(`updated_at = now()`);

    const sql = /*sql*/ `
  UPDATE documents
  SET status = 'pending' , ${sets.join(", ")}
  WHERE id = $${values.length + 1} AND user_id = $${values.length + 2}
  RETURNING id, user_id, title, description, url, category, status, created_at, updated_at`;
    const kq = await pool.query(sql, [...values, id, user_id]);
    return kq.rows[0];
  } catch (error) {
    throw error;
  }
}
export async function deleteDocument(user_id: number, id: number) {
  try {
    const document = await pool.query(
      /*sql */ `
      DELETE FROM documents WHERE user_id = $1 and id = $2
      `,
      [user_id, id],
    );
    return document.rowCount;
  } catch (error) {
    throw error;
  }
}
// tìm id của mình , hoặc tìm id bất kì
export async function findDocumentByIdAndUser(id: number, user_id?: number) {
  let values: unknown[] = [];
  values.push(id);
  try {
    let sql = `SELECT *from documents where id = $1`;
    if (user_id) {
      values.push(user_id);
      sql += ` AND user_id =$2`;
    }
    const document = await pool.query(sql, values);
    return document;
  } catch (error) {
    throw error;
  }
}
// ====PHẦN LƯU====

//Lưu bài
export async function saveDocuments(
  user_id: number,
  id: number,
  saved: boolean,
) {
  try {
    const document = await pool.query(
      /*sql */ `
      INSERT INTO saved_documents (user_id, document_id, save) VALUES ($1,$2,$3) ON CONFLICT (user_id, document_id) 
      DO UPDATE SET
      save = EXCLUDED.save
      RETURNING user_id,document_id,save 
      `,
      [user_id, id, saved],
    );
    return document.rows[0];
  } catch (err) {
    throw err;
  }
}
//Lấy bài đã lưu
export async function getDocumentsSaved(user_id: number) {
  try {
    const listDocumentsSaved = await pool.query(
      /*sql */ `
      SELECT d.id , d.title , d.description , d.url , d.category
      FROM saved_documents sd 
      JOIN documents d ON d.id = sd.document_id
      WHERE sd.user_id =$1 AND sd.save = true AND d.status = 'approved'
      ORDER BY d.id DESC
      `,
      [user_id],
    );
    return listDocumentsSaved.rows;
  } catch (error) {
    throw error;
  }
}
