import { ApiError, apiFetch } from "@/lib/api";

/**
 * Helper gọi API đăng nhập và đồng bộ dữ liệu bằng tài khoản cổng qldt của trường.
 * - Endpoint backend: POST /api/auth/qldt-login
 * - Không bao giờ lưu hay ghi log mật khẩu ở client.
 */

export const QLDT_STUDENT_CODE_PATTERN = /^[A-Z]{2}\d{6}$/;

/** Khóa sessionStorage chỉ lưu câu thông báo khi đăng nhập được nhưng đồng bộ lỗi. */
export const QLDT_SYNC_WARNING_KEY = "qldt-sync-warning";
export const QLDT_SYNC_WARNING_MESSAGE =
  "Đăng nhập được nhưng chưa đồng bộ được dữ liệu từ trường. Dữ liệu cũ vẫn giữ nguyên.";

export interface QldtLoginUser {
  id: number;
  student_code: string;
  full_name: string;
  role: string;
}

export type QldtSyncResult =
  | { ok: true }
  | { ok: false; reason: string };

export interface QldtSyncCounts {
  sessions: number;
  courses: number;
  manualConflicts?: number;
}

export interface QldtLoginResponse {
  message?: string;
  token: string;
  user: QldtLoginUser;
  sync?: QldtSyncResult;
  counts?: QldtSyncCounts;
}

/** Chuẩn hóa mã sinh viên: bỏ toàn bộ khoảng trắng và viết hoa. */
export function normalizeStudentCode(raw: string): string {
  return raw.replace(/\s+/g, "").toUpperCase();
}

/** Kiểm tra khuôn mã sinh viên KMA: 2 chữ cái viết hoa + 6 chữ số (VD: CT090304). */
export function isValidStudentCode(code: string): boolean {
  return QLDT_STUDENT_CODE_PATTERN.test(code);
}

/** Kiểm tra chuỗi đang gõ có còn khả năng hợp lệ theo khuôn ^[A-Z]{2}\d{6}$ hay không. */
export function isStudentCodePrefix(code: string): boolean {
  return /^[A-Z]{0,2}$/.test(code) || /^[A-Z]{2}\d{0,6}$/.test(code);
}

/** Gọi POST /api/auth/qldt-login để đăng nhập và đồng bộ lịch học + chương trình đào tạo. */
export async function loginWithQldt(
  studentCode: string,
  password: string,
  full = false, // true: tải lại cả chương trình + lớp (nút "Đồng bộ lại")
): Promise<QldtLoginResponse> {
  return apiFetch<QldtLoginResponse>("/auth/qldt-login", {
    method: "POST",
    body: { studentCode, password, full },
    skipAuth: true,
    redirectOn401: false,
  });
}

/** Đọc số giây chờ (retryAfterSeconds) từ body lỗi 429 nếu backend trả về. */
function extractRetryAfterSeconds(data: unknown): number | null {
  if (!data || typeof data !== "object") return null;
  const raw = (data as Record<string, unknown>).retryAfterSeconds;
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
    return raw;
  }
  return null;
}

/** Chuyển lỗi từ POST /api/auth/qldt-login sang thông báo tiếng Việt thân thiện. */
export function formatQldtError(err: unknown): string {
  if (!(err instanceof ApiError)) {
    return "Đăng nhập thất bại. Vui lòng thử lại.";
  }

  switch (err.status) {
    case 400:
      return err.message || "Thông tin đăng nhập chưa hợp lệ. Vui lòng kiểm tra lại.";
    case 401:
      return "Mã sinh viên hoặc mật khẩu qldt không đúng";
    case 403:
      return err.message || "Tài khoản không được phép đăng nhập bằng cổng qldt.";
    case 409:
      return err.message || "Tài khoản đang đồng bộ hoặc mã sinh viên đã gắn với tài khoản thường.";
    case 422:
      return "Cổng qldt đang yêu cầu mã xác nhận (CAPTCHA). Hãy đăng nhập qldt trên trình duyệt một lần rồi thử lại.";
    case 429: {
      const retrySeconds = extractRetryAfterSeconds(err.data);
      if (retrySeconds !== null) {
        const minutes = Math.max(1, Math.ceil(retrySeconds / 60));
        return `Thử quá nhiều lần. Vui lòng đợi ${minutes} phút`;
      }
      return err.message || "Thử quá nhiều lần. Vui lòng đợi vài phút rồi thử lại.";
    }
    case 502:
      return "Cổng qldt đang không phản hồi, thử lại sau";
    default:
      return err.message || "Đăng nhập thất bại. Vui lòng thử lại.";
  }
}

/** Lưu cảnh báo đồng bộ một lần vào sessionStorage (chỉ lưu câu thông báo, không lưu mật khẩu). */
export function saveQldtSyncWarning(message = QLDT_SYNC_WARNING_MESSAGE): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(QLDT_SYNC_WARNING_KEY, message);
  } catch {
    // Bỏ qua nếu trình duyệt chặn sessionStorage
  }
}

/** Đọc và xóa ngay cảnh báo đồng bộ một lần từ sessionStorage. */
export function consumeQldtSyncWarning(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const warning = window.sessionStorage.getItem(QLDT_SYNC_WARNING_KEY);
    if (warning) {
      window.sessionStorage.removeItem(QLDT_SYNC_WARNING_KEY);
      return warning;
    }
  } catch {
    // Bỏ qua nếu trình duyệt chặn sessionStorage
  }
  return null;
}
