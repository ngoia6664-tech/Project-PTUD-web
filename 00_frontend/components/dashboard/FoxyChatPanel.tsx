"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import {
  cancelAction,
  confirmAction,
  deleteAllConversations,
  deleteConversation,
  getConversation,
  listConversations,
  sendChat,
  streamChat,
  StreamUnavailableError,
  type ChatConversation,
  type ChatPendingAction,
  type ChatSource,
} from "@/lib/chatApi";

/* Khung chat thật của Foxy (gọi /api/chat). Dùng chung cho sinh viên và admin: khác nhau ở role và câu gợi ý.
   Chữ của mô hình hiển thị bằng React text (không render HTML/Markdown). */

export type ChatRole = "student" | "admin";

interface Msg {
  id: number;
  role: "user" | "foxy";
  text: string;
  sources?: ChatSource[];
  actions?: ChatPendingAction[];
}

const MAX_LEN = 1000;

// Thẻ đề xuất của admin: hiện description do server sinh, bấm Xác nhận/Hủy rồi khóa nút
function ActionCard({ action }: { action: ChatPendingAction }) {
  const [state, setState] = useState<"idle" | "working" | "done">("idle");
  const [result, setResult] = useState("");
  const run = async (kind: "confirm" | "cancel") => {
    setState("working");
    try {
      const data = kind === "confirm" ? await confirmAction(action.id) : await cancelAction(action.id);
      setResult(data.message);
    } catch (e) {
      setResult(e instanceof ApiError && e.status === 410 ? "Đề xuất đã hết hạn." : errorText(e));
    }
    setState("done");
  };
  return (
    <div className="foxy-proposal">
      <p>{action.description}</p>
      {state === "done" ? (
        <small role="status">{result}</small>
      ) : (
        <div className="foxy-proposal-btns">
          <button type="button" className="foxy-send" disabled={state === "working"} onClick={() => run("confirm")}>
            {action.actionType === "sync_news" && state === "working" ? "Đang chạy…" : "Xác nhận"}
          </button>
          <button type="button" className="foxy-tool" disabled={state === "working"} onClick={() => run("cancel")}>
            Hủy
          </button>
        </div>
      )}
    </div>
  );
}

const GREETING: Record<ChatRole, string> = {
  student: "Chào bạn, mình là Foxy. Mình tra được tin tức, lịch thi, tài liệu thư viện, lịch học và tiến độ chương trình của bạn. Hỏi mình nhé!",
  admin: "Chào admin, mình là Foxy. Mình xem được tình trạng đồng bộ tin, tin đang ẩn và số liệu tài khoản tổng hợp.",
};

// Tên công cụ server báo về -> chữ hiện cho người dùng
const TOOL_LABEL: Record<string, string> = {
  searchNews: "đang tra tin…",
  getExamSchedule: "đang xem lịch thi…",
  getMySchedule: "đang xem lịch học…",
  getMyCurriculumProgress: "đang xem chương trình học…",
  getMyGradeSummary: "đang tính GPA…",
  getSyncStatus: "đang xem đồng bộ tin…",
  getUserStats: "đang đếm tài khoản…",
  listHiddenNews: "đang xem tin ẩn…",
  searchDocuments: "đang tìm tài liệu…",
  proposeSyncNews: "đang tạo đề xuất…",
  proposeSetNewsVisibility: "đang tạo đề xuất…",
};

// Thông báo lỗi theo mã HTTP
function errorText(error: unknown): string {
  if (!(error instanceof ApiError)) return "Có lỗi xảy ra, thử lại sau nhé.";
  if (error.status === 401) return "Phiên đăng nhập đã hết hạn, hãy đăng nhập lại.";
  if (error.status === 429) {
    const retryAt = (error.data as { retryAt?: string } | null)?.retryAt;
    const time = retryAt ? new Date(retryAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) : "";
    return time ? `Bạn hỏi hơi nhiều rồi, thử lại lúc ${time} nhé.` : "Bạn hỏi hơi nhiều rồi, thử lại sau nhé.";
  }
  if (error.status === 503) return `${error.message}. Chatbot tạm thời không dùng được.`;
  return error.message;
}

export default function FoxyChatPanel({
  role,
  suggestions,
  onClose,
  onActivity,
}: {
  role: ChatRole;
  suggestions: string[];
  onClose: () => void;
  onActivity: (state: { typing: boolean; busy: boolean; thinking: boolean }) => void;
}) {
  const [view, setView] = useState<"chat" | "history">("chat");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(""); // "đang tra tin…"
  const [error, setError] = useState("");
  const [conversations, setConversations] = useState<ChatConversation[] | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const idRef = useRef(0);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const streaming = busy && messages.at(-1)?.role === "foxy" && messages.at(-1)!.text !== "";
  useEffect(() => {
    onActivity({ typing: draft.length > 0, busy, thinking: busy && !streaming });
  }, [draft, busy, streaming, onActivity]);
  useEffect(() => () => abortRef.current?.abort(), []); // đóng panel thì dừng câu đang hỏi
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, status]);
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const patchLast = (patch: (m: Msg) => Msg) => setMessages((list) => list.map((m, i) => (i === list.length - 1 ? patch(m) : m)));

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || text.length > MAX_LEN || busy) return;
      setError("");
      setDraft("");
      setBusy(true);
      setStatus("");
      setMessages((list) => [...list, { id: ++idRef.current, role: "user", text }, { id: ++idRef.current, role: "foxy", text: "" }]);
      const abort = new AbortController();
      abortRef.current = abort;
      try {
        let done;
        try {
          done = await streamChat({
            message: text,
            conversationId,
            signal: abort.signal,
            onTool: (name) => setStatus(TOOL_LABEL[name] ?? "đang tra cứu…"),
            onDelta: (chunk) => {
              setStatus("");
              patchLast((m) => ({ ...m, text: m.text + chunk }));
            },
          });
        } catch (streamError) {
          if (!(streamError instanceof StreamUnavailableError)) throw streamError;
          // Luồng hỏng trước khi nhận được gì: hỏi lại bằng bản không streaming
          const result = await sendChat(text, conversationId, abort.signal);
          patchLast((m) => ({ ...m, text: result.reply }));
          done = result;
        }
        setConversationId(done.conversationId);
        patchLast((m) => ({ ...m, sources: done.sources, actions: done.pendingActions }));
      } catch (e) {
        if (abort.signal.aborted) {
          patchLast((m) => ({ ...m, text: m.text ? m.text + " …(đã dừng)" : "(đã dừng)" }));
        } else {
          setMessages((list) => (list.at(-1)?.text === "" ? list.slice(0, -1) : list)); // bỏ bong bóng trống
          setError(errorText(e));
        }
      } finally {
        abortRef.current = null;
        setBusy(false);
        setStatus("");
        setTimeout(() => inputRef.current?.focus(), 0);
      }
    },
    [busy, conversationId],
  );

  const newChat = () => {
    abortRef.current?.abort();
    setMessages([]);
    setConversationId(undefined);
    setError("");
    setView("chat");
  };

  const openHistory = async () => {
    setView("history");
    setConversations(null);
    try {
      setConversations(await listConversations());
    } catch (e) {
      setError(errorText(e));
      setConversations([]);
    }
  };

  const openConversation = async (id: string) => {
    setError("");
    try {
      const stored = await getConversation(id);
      setMessages(stored.map((m) => ({ id: ++idRef.current, role: m.role === "user" ? "user" : "foxy", text: m.content })));
      setConversationId(id);
      setView("chat");
    } catch (e) {
      setError(errorText(e));
    }
  };

  const removeConversation = async (id: string) => {
    try {
      await deleteConversation(id);
      setConversations((list) => list?.filter((c) => c.id !== id) ?? null);
      if (id === conversationId) newChat();
    } catch (e) {
      setError(errorText(e));
    }
  };

  const removeAll = async () => {
    if (!window.confirm("Xóa toàn bộ lịch sử trò chuyện với Foxy?")) return;
    try {
      await deleteAllConversations();
      setConversations([]);
      newChat();
      setView("history");
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <div id="foxy-chat-panel" className="foxy-panel" role="dialog" aria-label="Trò chuyện với Foxy">
      <div className="foxy-head">
        <span className="foxy-avatar" aria-hidden="true" />
        <span className="foxy-head-text">
          <b>Foxy</b>
          <small>{status || (busy ? "đang trả lời…" : role === "admin" ? "trợ lý quản trị" : "trợ lý KMA Overall")}</small>
        </span>
        <button
          type="button"
          className="foxy-tool"
          onClick={view === "history" ? () => setView("chat") : openHistory}
          aria-pressed={view === "history"}
        >
          Lịch sử
        </button>
        <button type="button" className="foxy-tool" onClick={newChat}>
          Mới
        </button>
        <button type="button" className="foxy-close" onClick={onClose} aria-label="Đóng trò chuyện">
          ×
        </button>
      </div>

      {view === "history" ? (
        <div className="foxy-log foxy-history">
          {conversations === null && <p className="foxy-note">Đang tải…</p>}
          {conversations?.length === 0 && <p className="foxy-note">Chưa có cuộc trò chuyện nào.</p>}
          {conversations?.map((c) => (
            <div key={c.id} className={`foxy-conv${c.id === conversationId ? " is-active" : ""}`}>
              <button type="button" className="foxy-conv-open" onClick={() => openConversation(c.id)}>
                {c.title || "Cuộc trò chuyện"}
              </button>
              <button type="button" className="foxy-conv-del" onClick={() => removeConversation(c.id)} aria-label={`Xóa "${c.title}"`}>
                ×
              </button>
            </div>
          ))}
          {!!conversations?.length && (
            <button type="button" className="foxy-tool foxy-clear" onClick={removeAll}>
              Xóa hết
            </button>
          )}
        </div>
      ) : (
        <div className="foxy-log" ref={logRef} role="log" aria-live="polite" aria-relevant="additions">
          <div className="foxy-row foxy-row-foxy">
            <span className="foxy-avatar foxy-avatar-sm" aria-hidden="true" />
            <div className="foxy-line">
              <p className="foxy-text">{GREETING[role]}</p>
              {messages.length === 0 && (
                <div className="foxy-actions">
                  {suggestions.map((s) => (
                    <button key={s} type="button" className="foxy-action" onClick={() => send(s)} disabled={busy}>
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          {messages.map((m) =>
            m.role === "foxy" && m.text === "" ? (
              <div key={m.id} className="foxy-row foxy-row-foxy" aria-hidden="true">
                <span className="foxy-avatar foxy-avatar-sm" />
                <div className="foxy-line foxy-thinking">
                  <i />
                  <i />
                  <i />
                </div>
              </div>
            ) : (
              <div key={m.id} className={`foxy-row foxy-row-${m.role}`}>
                {m.role === "foxy" && <span className="foxy-avatar foxy-avatar-sm" aria-hidden="true" />}
                <div className="foxy-line">
                  <p className="foxy-text">{m.text}</p>
                  {m.actions?.map((a) => <ActionCard key={a.id} action={a} />)}
                  {!!m.sources?.length && (
                    <div className="foxy-sources">
                      <b>Nguồn</b>
                      {m.sources.map((s) => (
                        <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">
                          {s.title}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ),
          )}
        </div>
      )}

      {error && (
        <p className="foxy-error" role="alert">
          {error}
        </p>
      )}

      <form
        className="foxy-form"
        onSubmit={(e) => {
          e.preventDefault();
          send(draft);
        }}
      >
        <textarea
          ref={inputRef}
          className="foxy-input"
          rows={2}
          placeholder={busy ? "Foxy đang trả lời…" : "Hỏi Foxy…"}
          aria-label="Câu hỏi cho Foxy"
          value={draft}
          maxLength={MAX_LEN}
          disabled={busy}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            // Enter gửi, Shift+Enter xuống dòng
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(draft);
            }
          }}
        />
        {busy ? (
          <button type="button" className="foxy-send" onClick={() => abortRef.current?.abort()}>
            Dừng
          </button>
        ) : (
          <button type="submit" className="foxy-send" disabled={!draft.trim()}>
            Gửi
          </button>
        )}
      </form>
      <p className="foxy-note">
        <span>{draft.length}/{MAX_LEN}</span> Chatbot có thể sai, hãy kiểm tra nguồn.
        {/* shortcut: frontend không biết cờ CHATBOT_ALLOW_PERSONAL của server nên luôn hiện câu này cho sinh viên (mặc định bật) */}
        {role === "student" && " Lịch học của bạn được gửi tới dịch vụ AI của Google để trả lời."}
      </p>
    </div>
  );
}
