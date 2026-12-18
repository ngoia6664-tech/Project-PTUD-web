import { apiFetch } from "@/lib/api";

export const DOCUMENT_CATEGORIES = {
  it: "Công nghệ thông tin",
  security: "An toàn thông tin",
  electronics: "Điện tử – Viễn thông",
  general: "Đại cương",
  other: "Khác",
} as const;

export type DocumentCategory = keyof typeof DOCUMENT_CATEGORIES;
export type LibraryView = "all" | "saved" | "mine";

export interface LibraryDocument {
  id: number;
  title: string;
  description: string;
  url: string | null;
  category: DocumentCategory;
  createdAt: string | null;
  status: "pending" | "approved" | "rejected";
  rejectReason: string | null;
}

export interface DocumentInput {
  title: string;
  description?: string;
  url: string;
  category: DocumentCategory;
}

interface ApiDocument {
  id: number;
  title: string;
  description: string | null;
  url: string;
  category: DocumentCategory;
  created_at?: string;
  status?: LibraryDocument["status"];
  reject_reason?: string | null;
}

interface DocumentsResponse {
  ok: boolean;
  message?: string;
  documents?: ApiDocument[];
  listDocumentsSave?: ApiDocument[];
  listMyDocuments?: ApiDocument[];
}

// Kiểm tra cả giao thức và cấu trúc URL trước khi cho phép mở liên kết.
export function safeDocumentUrl(raw: string): string | null {
  try {
    const url = new URL(raw.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

export function validateDocument(input: DocumentInput): string | null {
  if (!input.title.trim() || input.title.trim().length > 150) {
    return "Tiêu đề phải có từ 1 đến 150 ký tự.";
  }
  if (input.description !== undefined &&
    (!input.description.trim() || input.description.trim().length > 150)) {
    return "Mô tả phải có từ 1 đến 150 ký tự hoặc để trống.";
  }
  const url = input.url.trim();
  if (url.length > 2048 || !(url.startsWith("http://") || url.startsWith("https://")) || !safeDocumentUrl(url)) {
    return "Liên kết phải là URL http/https hợp lệ, tối đa 2048 ký tự.";
  }
  if (!Object.hasOwn(DOCUMENT_CATEGORIES, input.category)) {
    return "Vui lòng chọn danh mục hợp lệ.";
  }
  return null;
}

function mapDocument(item: ApiDocument): LibraryDocument {
  return {
    id: item.id,
    title: item.title,
    description: item.description ?? "",
    url: safeDocumentUrl(item.url),
    category: item.category,
    createdAt: item.created_at ?? null,
    // Route /saved chỉ trả tài liệu đã duyệt và không trả ngày đăng.
    status: item.status ?? "approved",
    rejectReason: item.reject_reason ?? null,
  };
}

export async function getLibraryDocuments(view: LibraryView, signal?: AbortSignal): Promise<LibraryDocument[]> {
  const path = view === "all" ? "/documents" : `/documents/${view}`;
  const response = await apiFetch<DocumentsResponse>(path, { signal });
  const items = view === "all" ? response?.documents
    : view === "saved" ? response?.listDocumentsSave : response?.listMyDocuments;
  if (!response?.ok || !Array.isArray(items)) {
    throw new Error(response?.message || "Không thể tải danh sách tài liệu.");
  }
  return items.map(mapDocument);
}

export async function saveLibraryDocument(id: number, save: boolean): Promise<void> {
  const response = await apiFetch<{ ok: boolean; message?: string }>(`/documents/${id}`, {
    method: "POST", body: { save },
  });
  if (!response?.ok) throw new Error(response?.message || "Không thể cập nhật tài liệu đã lưu.");
}

export async function submitLibraryDocument(input: DocumentInput, id?: number): Promise<void> {
  const error = validateDocument(input);
  if (error) throw new Error(error);
  const response = await apiFetch<{ ok: boolean; message?: string }>(id === undefined ? "/documents" : `/documents/${id}`, {
    method: id === undefined ? "POST" : "PUT",
    body: {
      title: input.title.trim(),
      description: input.description?.trim(),
      url: input.url.trim(),
      category: input.category,
    },
  });
  if (!response?.ok) throw new Error(response?.message || "Không thể gửi tài liệu chờ duyệt.");
}

export async function deleteLibraryDocument(id: number): Promise<void> {
  await apiFetch(`/documents/${id}`, { method: "DELETE" });
}
