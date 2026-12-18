import { pool } from "../db/pool";

// Mọi câu đều lọc theo user_id: người dùng chỉ thấy/xóa được hội thoại của chính mình

export async function listConversations(userId: number) {
  const kq = await pool.query(
    `SELECT id, title, created_at, updated_at FROM chat_conversations
     WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 50`,
    [userId],
  );
  return kq.rows;
}

// Trả null nếu không có HOẶC không phải của user (không phân biệt hai trường hợp)
export async function getConversation(userId: number, conversationId: string) {
  const conv = await pool.query(
    `SELECT id, title, created_at, updated_at FROM chat_conversations WHERE id = $1 AND user_id = $2`,
    [conversationId, userId],
  );
  if (conv.rowCount === 0) return null;
  const messages = await pool.query(
    `SELECT id, role, content, created_at FROM chat_messages WHERE conversation_id = $1 ORDER BY id`,
    [conversationId],
  );
  return { ...conv.rows[0], messages: messages.rows };
}

// 8 tin gần nhất của hội thoại (đã kiểm quyền sở hữu), theo thứ tự cũ -> mới
export async function getRecentMessages(userId: number, conversationId: string) {
  const kq = await pool.query(
    `SELECT m.role, m.content FROM chat_messages m
     JOIN chat_conversations c ON c.id = m.conversation_id
     WHERE c.id = $1 AND c.user_id = $2
     ORDER BY m.id DESC LIMIT 8`,
    [conversationId, userId],
  );
  return kq.rows.reverse() as { role: "user" | "assistant"; content: string }[];
}

export async function conversationBelongsTo(userId: number, conversationId: string) {
  const kq = await pool.query(`SELECT 1 FROM chat_conversations WHERE id = $1 AND user_id = $2`, [conversationId, userId]);
  return (kq.rowCount ?? 0) > 0;
}

export async function createConversation(userId: number, title: string) {
  const kq = await pool.query(
    `INSERT INTO chat_conversations (user_id, title) VALUES ($1, $2) RETURNING id`,
    [userId, title],
  );
  return String(kq.rows[0].id);
}

// Lưu một cặp hỏi–đáp và cập nhật thời gian hội thoại, trong một transaction
export async function saveExchange(conversationId: string, question: string, answer: string) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO chat_messages (conversation_id, role, content) VALUES ($1, 'user', $2), ($1, 'assistant', $3)`,
      [conversationId, question, answer],
    );
    await client.query(`UPDATE chat_conversations SET updated_at = now() WHERE id = $1`, [conversationId]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function deleteConversation(userId: number, conversationId: string) {
  const kq = await pool.query(`DELETE FROM chat_conversations WHERE id = $1 AND user_id = $2`, [conversationId, userId]);
  return (kq.rowCount ?? 0) > 0; // tin nhắn tự xóa theo (ON DELETE CASCADE)
}

export async function deleteAllConversations(userId: number) {
  const kq = await pool.query(`DELETE FROM chat_conversations WHERE user_id = $1`, [userId]);
  return kq.rowCount ?? 0;
}

// ---------- Đề xuất hành động của admin ----------
// "Nhận" một đề xuất: một câu UPDATE duy nhất (tự là một transaction) chỉ thành công khi
// đúng admin đã tạo, chưa dùng và chưa hết hạn. Bấm đúp thì lần hai không còn dòng nào khớp.
export async function claimPendingAction(userId: number, actionId: string) {
  const kq = await pool.query(
    `UPDATE chat_pending_actions SET used_at = now()
     WHERE id = $1 AND user_id = $2 AND used_at IS NULL AND expires_at > now()
     RETURNING action_type, params`,
    [actionId, userId],
  );
  return kq.rows[0] as { action_type: string; params: Record<string, unknown> } | undefined;
}

// Khi nhận thất bại: tìm lý do (không có / của người khác -> null; đã dùng; hết hạn)
export async function getPendingActionState(userId: number, actionId: string) {
  const kq = await pool.query(
    `SELECT used_at IS NOT NULL AS used, expires_at <= now() AS expired
     FROM chat_pending_actions WHERE id = $1 AND user_id = $2`,
    [actionId, userId],
  );
  return kq.rows[0] as { used: boolean; expired: boolean } | undefined;
}
