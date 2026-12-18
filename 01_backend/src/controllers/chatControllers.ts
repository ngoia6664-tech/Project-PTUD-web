import { Request, Response } from "express";
import { pool } from "../db/pool";
import { geminiClient, isGeminiConfigured, LlmError, type LlmClient } from "../services/geminiClient";
import { askChatbot, sanitizeHistory, type ChatEvent, type HistoryItem } from "../services/chatService";
import { todayVN, toNewsId, type ChatRole, type ToolContext } from "../services/chatTools";
import { isSyncRunning, syncNews } from "../services/newsSync";
import { setNewsVisibility } from "../queries/newsQueries";
import {
  listConversations,
  getConversation,
  getRecentMessages,
  conversationBelongsTo,
  createConversation,
  saveExchange,
  deleteConversation,
  deleteAllConversations,
  claimPendingAction,
  getPendingActionState,
} from "../queries/chatQueries";

// Test thay client giả vào đây (không gọi Google thật)
export const chatDeps: { llmClient: LlmClient; isConfigured: () => boolean } = {
  llmClient: geminiClient,
  isConfigured: isGeminiConfigured,
};

// ---------- Giới hạn tần suất, đếm trong bộ nhớ ----------
// shortcut: đếm trong RAM nên khởi động lại server là về 0 và không dùng chung giữa nhiều máy chủ; đủ cho đồ án một server
const PER_MINUTE = 10;
const dailyLimit = (role: ChatRole) =>
  Number(role === "admin" ? process.env.CHAT_DAILY_LIMIT_ADMIN || 100 : process.env.CHAT_DAILY_LIMIT_STUDENT || 30);
const globalLimit = () => Number(process.env.CHAT_DAILY_LIMIT_GLOBAL || 400);

const recentRequests = new Map<number, number[]>(); // userId -> các mốc thời gian trong 1 phút qua
let usageDay = "";
const dailyUsage = new Map<number, number>();
let globalUsage = 0;
const busyUsers = new Set<number>(); // cờ chống chạy trùng theo user

// Nửa đêm kế tiếp theo giờ Việt Nam (UTC+7, không đổi giờ theo mùa)
function nextMidnightVN(): Date {
  const [y, m, d] = todayVN().split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1) - 7 * 3600_000);
}

// Trả null nếu được phép (và đã tính lượt), hoặc thời điểm có thể hỏi lại
function takeQuota(userId: number, role: ChatRole): Date | null {
  const now = Date.now();
  const times = (recentRequests.get(userId) ?? []).filter((t) => now - t < 60_000);
  if (times.length >= PER_MINUTE) return new Date(times[0] + 60_000);

  if (usageDay !== todayVN()) {
    usageDay = todayVN(); // sang ngày mới thì đếm lại
    dailyUsage.clear();
    globalUsage = 0;
  }
  const used = dailyUsage.get(userId) ?? 0;
  if (used >= dailyLimit(role) || globalUsage >= globalLimit()) return nextMidnightVN();

  times.push(now);
  recentRequests.set(userId, times);
  dailyUsage.set(userId, used + 1);
  globalUsage++;
  return null;
}

// Test gọi để xóa bộ đếm giữa các ca
export function resetChatLimitsForTest() {
  recentRequests.clear();
  dailyUsage.clear();
  globalUsage = 0;
  busyUsers.clear();
}

// ---------- Hàm phụ ----------
const isConversationId = (v: unknown): v is string => typeof v === "string" && /^[1-9]\d{0,17}$/.test(v);

// Vai trò lấy từ DB (không tin role trong body; token cũ có thể còn ghi role cũ)
async function loadUser(res: Response): Promise<{ userId: number; role: ChatRole } | null> {
  const userId = Number(res.locals.user?.id);
  const kq = await pool.query(`SELECT role FROM users WHERE id = $1`, [userId]);
  if (kq.rowCount === 0) return null;
  return { userId, role: kq.rows[0].role === "admin" ? "admin" : "student" };
}

function llmErrorToHttp(error: unknown): { status: number; message: string } {
  if (error instanceof LlmError) {
    if (error.kind === "not_configured") return { status: 503, message: "Chatbot chưa được cấu hình" };
    if (error.kind === "quota") return { status: 503, message: "Chatbot đang quá tải, thử lại sau ít phút" };
    if (error.kind === "timeout") return { status: 504, message: "Chatbot phản hồi quá lâu, thử lại sau" };
    if (error.kind === "blocked") return { status: 400, message: "Câu hỏi hoặc câu trả lời bị bộ lọc nội dung chặn" };
    return { status: 502, message: "Dịch vụ AI đang gặp lỗi, thử lại sau" };
  }
  return { status: 500, message: "Lỗi server" };
}

// Chỉ log metadata: KHÔNG log câu hỏi, câu trả lời hay dữ liệu công cụ
function logChat(userId: number, role: string, startedAt: number, tools: string[], status: number) {
  console.log(`[chat] user=${userId} role=${role} ms=${Date.now() - startedAt} tools=${tools.join(",") || "-"} status=${status}`);
}

// ---------- Xử lý chung cho /api/chat và /api/chat/stream ----------
async function handleChat(req: Request, res: Response, stream: boolean) {
  const startedAt = Date.now();
  const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
  const conversationId = req.body?.conversationId;
  if (!message || message.length > 1000) {
    res.status(400).json({ ok: false, message: "Câu hỏi phải có từ 1 đến 1000 ký tự" });
    return;
  }
  if (conversationId !== undefined && conversationId !== null && !isConversationId(conversationId)) {
    res.status(400).json({ ok: false, message: "conversationId không hợp lệ" });
    return;
  }
  if (!chatDeps.isConfigured()) {
    res.status(503).json({ ok: false, message: "Chatbot chưa được cấu hình" });
    return;
  }

  let user: Awaited<ReturnType<typeof loadUser>>;
  try {
    user = await loadUser(res);
  } catch {
    res.status(500).json({ ok: false, message: "Lỗi server" });
    return;
  }
  if (!user) {
    res.status(401).json({ ok: false, message: "Phiên đăng nhập không đúng" });
    return;
  }
  const { userId, role } = user;
  if (busyUsers.has(userId)) {
    res.status(409).json({ ok: false, message: "Câu hỏi trước chưa trả lời xong" });
    return;
  }
  const retryAt = takeQuota(userId, role);
  if (retryAt) {
    res.status(429).json({ ok: false, message: "Bạn đã hỏi quá nhiều, thử lại sau", retryAt: retryAt.toISOString() });
    return;
  }

  busyUsers.add(userId); // từ đây trở đi PHẢI hạ cờ trong finally
  const abort = new AbortController();
  // Client đóng kết nối trước khi xong -> hủy lời gọi Gemini
  res.on("close", () => {
    if (!res.writableFinished) abort.abort();
  });
  const toolsUsed: string[] = [];
  let heartbeat: NodeJS.Timeout | undefined;
  const send = (event: string, data: unknown) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  try {
    let history: HistoryItem[];
    if (conversationId) {
      // Có conversationId: lịch sử lấy từ DB (đã kiểm chủ sở hữu), bỏ qua history client gửi
      if (!(await conversationBelongsTo(userId, conversationId))) {
        res.status(404).json({ ok: false, message: "Không tìm thấy hội thoại" });
        logChat(userId, role, startedAt, toolsUsed, 404);
        return;
      }
      history = (await getRecentMessages(userId, conversationId)).map((m) => ({ role: m.role, text: m.content }));
    } else {
      history = sanitizeHistory(req.body?.history);
    }

    if (stream) {
      res.status(200).set({
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no", // nginx không gom đệm
      });
      res.flushHeaders();
      heartbeat = setInterval(() => res.write(": ping\n\n"), 15_000);
    }

    const ctx: ToolContext = { userId, role, sources: [], pendingActions: [] };
    const onEvent = (e: ChatEvent) => {
      if (e.type === "tool") toolsUsed.push(e.name);
      if (stream) send(e.type, e.type === "tool" ? { name: e.name } : { text: e.text });
    };
    const { reply } = await askChatbot({ ctx, message, history, llmClient: chatDeps.llmClient, onEvent, signal: abort.signal });

    const convId = conversationId || (await createConversation(userId, message.slice(0, 50)));
    await saveExchange(convId, message, reply);
    // Nguồn dựng từ kết quả công cụ ở server (đã lọc URL), tối đa 3; không lấy từ chữ mô hình viết
    const payload = { conversationId: convId, sources: ctx.sources.slice(0, 3), pendingActions: ctx.pendingActions };
    if (stream) {
      send("done", payload);
      res.end();
    } else {
      res.status(200).json({ ok: true, reply, ...payload });
    }
    logChat(userId, role, startedAt, toolsUsed, 200);
  } catch (error) {
    const { status, message: msg } = abort.signal.aborted ? { status: 499, message: "Đã hủy" } : llmErrorToHttp(error);
    if (res.headersSent) {
      if (!res.writableEnded) {
        send("error", { status, message: msg });
        res.end();
      }
    } else {
      res.status(status).json({ ok: false, message: msg });
    }
    logChat(userId, role, startedAt, toolsUsed, status);
  } finally {
    if (heartbeat) clearInterval(heartbeat);
    busyUsers.delete(userId);
  }
}

// POST /api/chat (không streaming, dự phòng)
export const chatController = (req: Request, res: Response) => handleChat(req, res, false);
// POST /api/chat/stream (SSE)
export const chatStreamController = (req: Request, res: Response) => handleChat(req, res, true);

// ---------- Hội thoại của chính user ----------
export async function listConversationsController(req: Request, res: Response) {
  try {
    res.json({ ok: true, conversations: await listConversations(Number(res.locals.user.id)) });
  } catch {
    res.status(500).json({ ok: false, message: "Lỗi server" });
  }
}

export async function getConversationController(req: Request, res: Response) {
  const id = req.params.id;
  try {
    const conv = isConversationId(id) ? await getConversation(Number(res.locals.user.id), id) : null;
    // Không phân biệt "không tồn tại" và "của người khác"
    if (!conv) {
      res.status(404).json({ ok: false, message: "Không tìm thấy hội thoại" });
      return;
    }
    res.json({ ok: true, conversation: conv });
  } catch {
    res.status(500).json({ ok: false, message: "Lỗi server" });
  }
}

export async function deleteConversationController(req: Request, res: Response) {
  const id = req.params.id;
  try {
    const deleted = isConversationId(id) && (await deleteConversation(Number(res.locals.user.id), id));
    if (!deleted) {
      res.status(404).json({ ok: false, message: "Không tìm thấy hội thoại" });
      return;
    }
    res.json({ ok: true, message: "Đã xóa hội thoại" });
  } catch {
    res.status(500).json({ ok: false, message: "Lỗi server" });
  }
}

export async function deleteAllConversationsController(req: Request, res: Response) {
  try {
    const count = await deleteAllConversations(Number(res.locals.user.id));
    res.json({ ok: true, message: "Đã xóa toàn bộ hội thoại", deleted: count });
  } catch {
    res.status(500).json({ ok: false, message: "Lỗi server" });
  }
}

// ---------- Xác nhận / hủy đề xuất của admin ----------
// Chỉ nhận id trên đường dẫn; mọi tham số hành động lấy từ DB (đã kiểm khi tạo, kiểm lại ở đây).
const isUuid = (v: unknown): v is string =>
  typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

async function claimOrRespond(req: Request, res: Response) {
  const id = req.params.id;
  const user = await loadUser(res);
  // requireAdmin chỉ xem role trong token; kiểm lại role trong DB cho hành động ghi
  if (!user || user.role !== "admin") {
    res.status(403).json({ ok: false, message: "Tài khoản không phải admin" });
    return null;
  }
  if (!isUuid(id)) {
    res.status(404).json({ ok: false, message: "Không tìm thấy đề xuất" });
    return null;
  }
  const action = await claimPendingAction(user.userId, id);
  if (action) return action;
  const state = await getPendingActionState(user.userId, id);
  if (!state) res.status(404).json({ ok: false, message: "Không tìm thấy đề xuất" });
  else if (state.used) res.status(409).json({ ok: false, message: "Đề xuất đã được xử lý" });
  else res.status(410).json({ ok: false, message: "Đề xuất đã hết hạn" });
  return null;
}

// POST /api/chat/actions/:id/confirm
export async function confirmActionController(req: Request, res: Response) {
  try {
    // Đang đồng bộ thì báo 409 trước, để không "dùng mất" đề xuất
    if (isSyncRunning()) {
      const peek = isUuid(req.params.id)
        ? await pool.query(`SELECT action_type FROM chat_pending_actions WHERE id = $1`, [req.params.id])
        : null;
      if (peek?.rows[0]?.action_type === "sync_news") {
        res.status(409).json({ ok: false, message: "Đang đồng bộ, vui lòng đợi lần trước xong" });
        return;
      }
    }
    const action = await claimOrRespond(req, res);
    if (!action) return;

    if (action.action_type === "sync_news") {
      const result = await syncNews(); // đúng hàm admin vẫn dùng ở /api/admin/news/sync
      res.json({ ok: true, message: "Đồng bộ tin xong", result });
      return;
    }
    if (action.action_type === "set_news_visibility") {
      const newsId = toNewsId(action.params?.newsId);
      const isVisible = action.params?.isVisible;
      if (newsId === null || typeof isVisible !== "boolean") {
        res.status(400).json({ ok: false, message: "Đề xuất không hợp lệ" });
        return;
      }
      const row = await setNewsVisibility(newsId, isVisible);
      if (!row) {
        res.status(404).json({ ok: false, message: "Tin không còn tồn tại" });
        return;
      }
      res.json({ ok: true, message: isVisible ? `Đã hiện tin #${newsId}` : `Đã ẩn tin #${newsId}`, result: row });
      return;
    }
    res.status(400).json({ ok: false, message: "Loại đề xuất không hỗ trợ" });
  } catch (error: any) {
    if (error?.message === "Đang có một lần đồng bộ khác chạy") {
      res.status(409).json({ ok: false, message: "Đang đồng bộ, vui lòng đợi lần trước xong" });
      return;
    }
    console.error("[chat] confirm action lỗi");
    res.status(500).json({ ok: false, message: "Lỗi server" });
  }
}

// POST /api/chat/actions/:id/cancel
export async function cancelActionController(req: Request, res: Response) {
  try {
    if (await claimOrRespond(req, res)) res.json({ ok: true, message: "Đã hủy đề xuất" });
  } catch {
    res.status(500).json({ ok: false, message: "Lỗi server" });
  }
}
