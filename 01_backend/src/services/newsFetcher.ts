// Chỉ cho phép tải từ hai trang của trường
const ALLOWED_HOSTS = new Set(["actvn.edu.vn", "ktdbcl.actvn.edu.vn"]);
export const ACTVN_BASE = "https://actvn.edu.vn";
export const KTDBCL_BASE = "https://ktdbcl.actvn.edu.vn";

// Ghép đường dẫn với địa chỉ gốc; nếu đích đến không phải trang của trường thì trả null
export function toSafeUrl(path: string, base: string): string | null {
  try {
    const url = new URL(path, base);
    // url.port !== "" : chặn cổng lạ như https://actvn.edu.vn:8443 (chỉ nhận cổng https mặc định)
    if (url.protocol !== "https:" || !ALLOWED_HOSTS.has(url.hostname) || url.port !== "")
      return null;
    return url.toString();
  } catch {
    return null; // địa chỉ hỏng
  }
}
const FETCH_TIMEOUT_MS = 10_000;
const MAX_HTML_LENGTH = 2_000_000; // chặn trang quá lớn
const USER_AGENT = "KMA-Overall-StudentProject/1.0 (university course project)";

// Tải một trang HTML của trường; lỗi bất kỳ thì throw (nơi gọi sẽ bắt bằng try/catch)
export async function fetchPage(path: string, base: string): Promise<string> {
  const safeUrl = toSafeUrl(path, base);
  if (!safeUrl) throw new Error("Địa chỉ không nằm trong danh sách cho phép");

  const res = await fetch(safeUrl, {
    headers: { "User-Agent": USER_AGENT, Accept: "text/html" },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), // quá 10 giây thì tự hủy
    redirect: "error", // không đi theo chuyển hướng sang nơi khác
  });
  // TODO 1: nếu !res.ok thì throw new Error(`Trang trả về mã ${res.status}`)
  if (!res.ok) throw new Error(`Trang trả về mã ${res.status}`);
  // TODO 2: const type = res.headers.get("content-type") ?? "";
  //         nếu type không chứa "text/html" (dùng .includes) thì throw new Error("Không phải trang HTML")
  const type = res.headers.get("content-type") ?? "";
  if (!type.includes("text/html")) throw new Error("Không phải trang HTML");
  // Báo trước kích thước quá lớn thì dừng luôn, không tải cả trang vào bộ nhớ
  if (Number(res.headers.get("content-length") ?? 0) > MAX_HTML_LENGTH)
    throw new Error("Trang HTML quá lớn");
  const html = await res.text();
  // kiểm lại sau khi tải, vì máy chủ có thể không gửi content-length
  if (html.length > MAX_HTML_LENGTH) throw new Error("Trang HTML quá lớn");
  return html;
}
