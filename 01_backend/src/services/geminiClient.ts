// Gọi Gemini bằng fetch thuần (không cài SDK). Khóa và tên mô hình chỉ đọc từ .env.
// API: POST .../models/{model}:streamGenerateContent?alt=sse, trả về luồng SSE "data: {json}".

// Một lượt hội thoại theo định dạng của Gemini: role "user" hoặc "model", mỗi lượt có nhiều "part"
export type LlmPart =
  | { text: string }
  | { functionCall: { name: string; args?: Record<string, unknown> } }
  | { functionResponse: { name: string; response: Record<string, unknown> } };
export interface LlmContent {
  role: "user" | "model";
  parts: LlmPart[];
}
export interface LlmToolDeclaration {
  name: string;
  description: string;
  parameters: Record<string, unknown>; // JSON schema kiểu OpenAPI
}
export interface LlmRequest {
  system: string;
  contents: LlmContent[];
  tools: LlmToolDeclaration[];
  signal: AbortSignal;
  onText: (chunk: string) => void; // gọi mỗi khi có thêm một đoạn chữ
}
export interface LlmResult {
  text: string;
  functionCalls: { name: string; args: Record<string, unknown> }[];
  // Nguyên văn các part mô hình trả về: phải gửi lại y nguyên ở lượt sau
  // (mô hình Gemini mới gắn "thoughtSignature" vào lời gọi công cụ và kiểm tra nó)
  modelParts: LlmPart[];
}
// Test truyền client giả có cùng hình dạng này
export interface LlmClient {
  generate(req: LlmRequest): Promise<LlmResult>;
}

// Lỗi có tên để controller đổi thành thông báo thân thiện. KHÔNG chứa khóa/headers/body.
export class LlmError extends Error {
  constructor(public kind: "not_configured" | "quota" | "server" | "timeout" | "blocked") {
    super("LLM_" + kind);
  }
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_MODEL);
}

export const geminiClient: LlmClient = {
  async generate({ system, contents, tools, signal, onText }) {
    const key = process.env.GEMINI_API_KEY;
    const model = process.env.GEMINI_MODEL;
    if (!key || !model) throw new LlmError("not_configured");

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
    let res: Response;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key }, // khóa ở header, không ở URL
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents,
          tools: tools.length ? [{ functionDeclarations: tools }] : undefined,
        }),
        signal,
      });
    } catch {
      throw new LlmError("timeout"); // bị hủy (quá giờ / client ngắt) hoặc mất mạng
    }
    if (res.status === 429) throw new LlmError("quota");
    if (!res.ok || !res.body) throw new LlmError("server");

    const result: LlmResult = { text: "", functionCalls: [], modelParts: [] };
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        // Mỗi sự kiện SSE kết thúc bằng một dòng trống
        let cut: number;
        while ((cut = buffer.search(/\r?\n\r?\n/)) !== -1) {
          const event = buffer.slice(0, cut);
          buffer = buffer.slice(cut).replace(/^\r?\n\r?\n/, "");
          const data = event
            .split(/\r?\n/)
            .filter((line) => line.startsWith("data:"))
            .map((line) => line.slice(5).trim())
            .join("");
          if (data) readChunk(JSON.parse(data), result, onText);
        }
      }
    } catch (error) {
      if (error instanceof LlmError) throw error;
      throw new LlmError("timeout");
    }
    return result;
  },
};

// Đọc một mảnh JSON của Gemini: lấy chữ, lời gọi công cụ, và phát hiện bị chặn nội dung
function readChunk(chunk: any, result: LlmResult, onText: (t: string) => void) {
  if (chunk?.promptFeedback?.blockReason) throw new LlmError("blocked");
  const candidate = chunk?.candidates?.[0];
  if (candidate?.finishReason === "SAFETY" || candidate?.finishReason === "PROHIBITED_CONTENT")
    throw new LlmError("blocked");
  for (const part of candidate?.content?.parts ?? []) {
    result.modelParts.push(part);
    if (typeof part.text === "string" && !part.thought) {
      result.text += part.text;
      onText(part.text);
    }
    if (part.functionCall?.name) {
      result.functionCalls.push({ name: String(part.functionCall.name), args: part.functionCall.args ?? {} });
    }
  }
}
