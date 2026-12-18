import { apiFetch, ApiError, clearAuthToken, getApiBaseUrl, getAuthToken } from "@/lib/api";

/* Gọi API chatbot. Lịch sử chỉ lấy từ API, không lưu localStorage.
   Luồng trả lời đọc bằng fetch + ReadableStream (EventSource không gửi được POST và header Authorization). */

export interface ChatSource {
  title: string;
  url: string;
}
export interface ChatPendingAction {
  id: string;
  description: string;
  actionType: string;
}
export interface ChatDone {
  conversationId: string;
  sources: ChatSource[];
  pendingActions: ChatPendingAction[];
}
export interface ChatConversation {
  id: string;
  title: string;
  updated_at: string;
}
export interface ChatStoredMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export async function listConversations(): Promise<ChatConversation[]> {
  const data = await apiFetch<{ conversations: ChatConversation[] }>("/chat/conversations");
  return data.conversations.map((c) => ({ ...c, id: String(c.id) }));
}

export async function getConversation(id: string): Promise<ChatStoredMessage[]> {
  const data = await apiFetch<{ conversation: { messages: ChatStoredMessage[] } }>(
    `/chat/conversations/${encodeURIComponent(id)}`,
  );
  return data.conversation.messages.map((m) => ({ ...m, id: String(m.id) }));
}

export async function deleteConversation(id: string): Promise<void> {
  await apiFetch(`/chat/conversations/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function deleteAllConversations(): Promise<void> {
  await apiFetch("/chat/conversations", { method: "DELETE" });
}

// Bản không streaming (dự phòng khi luồng hỏng)
export async function sendChat(message: string, conversationId?: string, signal?: AbortSignal) {
  return apiFetch<ChatDone & { reply: string }>("/chat", {
    method: "POST",
    body: { message, conversationId },
    signal,
  });
}

interface StreamOptions {
  message: string;
  conversationId?: string;
  signal: AbortSignal;
  onTool: (name: string) => void;
  onDelta: (text: string) => void;
}

// Lỗi riêng: luồng hỏng trước khi nhận được gì -> nơi gọi tự chuyển sang sendChat
export class StreamUnavailableError extends Error {}

export async function streamChat({ message, conversationId, signal, onTool, onDelta }: StreamOptions): Promise<ChatDone> {
  let res: Response;
  try {
    res = await fetch(`${getApiBaseUrl()}/chat/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${getAuthToken() ?? ""}`,
      },
      body: JSON.stringify({ message, conversationId }),
      signal,
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new StreamUnavailableError();
  }

  // Lỗi trả JSON (400/401/409/429/503…) như các API khác
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    if (res.status === 401) {
      clearAuthToken();
      window.location.replace("/login");
    }
    throw new ApiError(data?.message ?? "Chatbot đang gặp lỗi.", res.status, data);
  }
  if (!res.body || !res.headers.get("content-type")?.includes("text/event-stream")) {
    throw new StreamUnavailableError();
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let received = false;
  for (;;) {
    let chunk: ReadableStreamReadResult<Uint8Array>;
    try {
      chunk = await reader.read();
    } catch (error) {
      if (signal.aborted || received) throw error;
      throw new StreamUnavailableError();
    }
    if (chunk.done) break;
    buffer += decoder.decode(chunk.value, { stream: true });
    let cut: number;
    // Mỗi sự kiện SSE kết thúc bằng một dòng trống; dòng bắt đầu bằng ":" là nhịp giữ kết nối
    while ((cut = buffer.indexOf("\n\n")) !== -1) {
      const block = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 2);
      const event = block.match(/^event: (.+)$/m)?.[1];
      const raw = block.match(/^data: (.+)$/m)?.[1];
      if (!event || !raw) continue;
      received = true;
      const data = JSON.parse(raw);
      if (event === "tool") onTool(String(data.name));
      else if (event === "delta") onDelta(String(data.text));
      else if (event === "done") return data as ChatDone;
      else if (event === "error") throw new ApiError(data.message ?? "Chatbot đang gặp lỗi.", data.status ?? 500, data);
    }
  }
  if (!received) throw new StreamUnavailableError();
  throw new ApiError("Kết nối bị ngắt giữa chừng.", 0);
}

// Admin xác nhận / hủy đề xuất: chỉ gửi id, server tự lấy tham số đã lưu
export async function confirmAction(id: string) {
  return apiFetch<{ message: string }>(`/chat/actions/${encodeURIComponent(id)}/confirm`, { method: "POST" });
}
export async function cancelAction(id: string) {
  return apiFetch<{ message: string }>(`/chat/actions/${encodeURIComponent(id)}/cancel`, { method: "POST" });
}
