import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import * as cheerio from "cheerio";

export type QldtErrorCode =
  | "invalid_credentials"
  | "captcha_required"
  | "qldt_unavailable"
  | "layout_changed"
  | "timeout";

export class QldtError extends Error {
  constructor(public code: QldtErrorCode) {
    super(code);
  }
}

// Chỉ đồng bộ lịch học + chương trình đào tạo. Bảng điểm KHÔNG lấy từ qldt (sinh viên tự dán).
export interface QldtPages {
  scheduleHtml: string;
  curriculumHtml: string | null; // null khi được yêu cầu bỏ qua (chương trình còn mới)
}

export interface QldtLoginResult {
  fullName: string | null;
  adminClass: string | null;
  pages: QldtPages | null;
  pagesError: QldtErrorCode | null;
}

// Bỏ bớt trang để đăng nhập nhanh hơn: chương trình còn mới, lớp hành chính đã biết
export interface QldtSkip {
  curriculum?: boolean;
  grades?: boolean;
}

export interface QldtClient {
  loginAndFetch(studentCode: string, password: string, skip?: QldtSkip): Promise<QldtLoginResult>;
}

interface QldtOptions {
  baseUrl?: string;
  allowedHosts?: string[];
  delayMs?: number;
  timeoutMs?: number;
}

const HOST = "qldt.actvn.edu.vn";
const LOGIN = "/CMCSoft.IU.Web.info/login.aspx";
const SCHEDULE = "/CMCSoft.IU.Web.Info/Reports/Form/StudentTimeTable.aspx";
const CURRICULUM = "/CMCSoft.IU.Web.Info/CourseByFieldTree.aspx";
const GRADES = "/CMCSoft.IU.Web.info/StudentMark.aspx";
const LOGOUT = "PageHeader1$SignOut$ibnLogout";
const MAX_BYTES = 2_000_000;
const MAX_REDIRECTS = 5;

function encodeQldtPassword(raw: string): string {
  // Đã xác nhận từ trang login.aspx thật: trình duyệt luôn thay ô mật khẩu bằng
  // CryptoJS.MD5(matKhau).toString() (MD5 hex chữ thường) trước khi gửi, cả khi ô mất focus
  // (onblur="md5(this)") lẫn khi nhấn Enter. Server làm y hệt để qldt nhận như trình duyệt.
  return createHash("md5").update(raw).digest("hex");
}

function asQldtError(error: unknown): QldtError {
  return error instanceof QldtError ? error : new QldtError("qldt_unavailable");
}

// Đếm cả số byte thực sau giải nén, kể cả khi máy chủ không gửi Content-Length.
// Chỉ ghi nhãn, mã HTTP và hostname; không ghi URL, đường dẫn, header, cookie, body.
function logUnavailable(reason: string, host: string, status?: number) {
  console.error(`[qldt] unavailable reason=${reason}${status === undefined ? "" : ` status=${status}`} host=${host}`);
}

async function readHtml(response: Response, host: string): Promise<string> {
  if (!response.body) throw new QldtError("layout_changed");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      logUnavailable("too-large", host, response.status);
      throw new QldtError("qldt_unavailable");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function checkCaptcha($: cheerio.CheerioAPI) {
  const label = /mã\s+(xác\s+nhận|bảo\s+vệ)/i;
  const hasCaptcha = $("img, input").toArray().some((el) =>
    Object.entries(el.attribs).some(([name, value]) => /captcha/i.test(name + " " + value) || label.test(value)),
  );
  if (hasCaptcha || label.test($("body").prop("innerText") ?? "")) {
    throw new QldtError("captcha_required");
  }
}

// Mỗi lần đăng nhập có phiên riêng, kể cả khi hai sinh viên dùng chung client.
function createSession({
  baseUrl = `https://${HOST}`, allowedHosts = [HOST], delayMs = 300, timeoutMs = 15_000,
}: QldtOptions) {
  const base = new URL(baseUrl);
  const cookies = new Map<string, string>();
  let firstRequest = true;

  function checkUrl(url: URL) {
    const local = url.hostname === "127.0.0.1";
    const secure = url.protocol === "https:" || (local && url.protocol === "http:");
    // Không chuyển phiên sang cổng khác, không tải hồ sơ kể cả qua redirect.
    const profile = /StudentProfileNew|HoSoSinhVien|%/i.test(decodeURIComponent(url.pathname));
    if (!secure || !allowedHosts.includes(url.hostname) || url.origin !== base.origin ||
        (!local && url.port) || url.username || url.password || profile) {
      const reason = !secure ? "insecure-protocol" : !allowedHosts.includes(url.hostname) ? "host-not-allowed"
        : profile ? "profile-blocked" : "url-not-allowed";
      logUnavailable(reason, url.hostname);
      throw new QldtError("qldt_unavailable");
    }
  }

  return async function request(path: string, form?: URLSearchParams) {
    let url = new URL(path, base);
    for (let redirects = 0; ; redirects++) {
      checkUrl(url);
      if (!firstRequest && delayMs > 0) await sleep(delayMs);
      firstRequest = false;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const startedAt = Date.now();
      try {
        const headers = new Headers({ "User-Agent": "KMA-Overall student project (educational)" });
        if (cookies.size) {
          headers.set("Cookie", Array.from(cookies, ([k, v]) => `${k}=${v}`).join("; "));
        }
        if (form) headers.set("Content-Type", "application/x-www-form-urlencoded");
        const response = await fetch(url, {
          method: form ? "POST" : "GET", headers, body: form,
          redirect: "manual", signal: controller.signal,
        });
        for (const cookie of response.headers.getSetCookie()) {
          const pair = cookie.split(";", 1)[0];
          const i = pair.indexOf("=");
          if (i > 0) cookies.set(pair.slice(0, i).trim(), pair.slice(i + 1));
        }
        if (Number(response.headers.get("content-length")) > MAX_BYTES) {
          logUnavailable("too-large", url.hostname, response.status);
          throw new QldtError("qldt_unavailable");
        }
        if ([301, 302, 303, 307, 308].includes(response.status)) {
          const location = response.headers.get("location");
          if (!location) {
            logUnavailable("redirect-no-location", url.hostname, response.status);
            throw new QldtError("qldt_unavailable");
          }
          if (redirects >= MAX_REDIRECTS) {
            logUnavailable("redirect-limit", URL.parse(location, url)?.hostname ?? url.hostname, response.status);
            throw new QldtError("qldt_unavailable");
          }
          url = new URL(location, url);
          // Chỉ 307 và 308 giữ nguyên POST cùng dữ liệu form.
          if (response.status !== 307 && response.status !== 308) form = undefined;
          continue;
        }
        if (!response.ok) {
          logUnavailable("not-ok", url.hostname, response.status);
          throw new QldtError("qldt_unavailable");
        }
        const html = await readHtml(response, url.hostname);
        const $ = cheerio.load(html);
        checkCaptcha($);
        return { url: url.href, html, $ };
      } catch (error) {
        if (!(error instanceof QldtError)) {
          // Chỉ ghi mã lỗi + hostname + thời gian; không ghi URL, header, cookie, body.
          // AbortError có code=20 (số cũ của DOMException), nên chỉ lấy code dạng chuỗi.
          const e = error as { code?: unknown; name?: string; cause?: { code?: string } };
          const code = e?.cause?.code ?? (typeof e?.code === "string" ? e.code : e?.name);
          console.error(`[qldt] network error code=${code} host=${url.hostname} took=${Date.now() - startedAt}ms`);
        }
        if (controller.signal.aborted) throw new QldtError("timeout");
        throw asQldtError(error);
      } finally {
        clearTimeout(timer);
        controller.abort(); // Dừng đọc phần thân còn lại nếu chuyển hướng hoặc gặp lỗi.
      }
    }
  };
}

interface Page {
  url: string;
  html: string;
  $: cheerio.CheerioAPI;
}

type RequestPage = (path: string, form?: URLSearchParams) => Promise<Page>;

function postback(page: Page, target: string) {
  const form = page.$("form").first();
  const fields = new URLSearchParams(form.find("input[type=hidden], select").serialize());
  fields.set("__EVENTTARGET", target);
  fields.set("__EVENTARGUMENT", "");
  return fields;
}

async function login(request: RequestPage, studentCode: string, password: string) {
  const page = await request(LOGIN);
  const form = page.$("form#Form1");
  // serialize giữ các trường ẩn và lựa chọn hiện tại của các ô select.
  const fields = new URLSearchParams(form.serialize());
  if (!fields.has("txtUserName") || !fields.has("txtPassword") || !fields.has("__VIEWSTATE")) {
    throw new QldtError("layout_changed");
  }
  fields.set("txtUserName", studentCode);
  fields.set("txtPassword", encodeQldtPassword(password));
  fields.set("btnSubmit", "Đăng nhập");
  const home = await request(page.url, fields);
  const $ = home.$;
  // Còn ô mật khẩu = vẫn ở trang đăng nhập = sai. Không dựa vào #lblErrorInfo vì trang
  // Đăng ký học (nơi qldt chuyển tới sau khi đăng nhập) cũng có ô này để báo việc khác.
  if ($("input[name=txtPassword]").length) {
    throw new QldtError("invalid_credentials");
  }
  const fullName = $("#PageHeader1_lblUserFullName, #lblUserFullName").first().text().trim() || null;
  if (!fullName && !$(`a[href*="${LOGOUT}"], [onclick*="${LOGOUT}"], [name="${LOGOUT}"]`).length) {
    throw new QldtError("layout_changed");
  }
  return { home, fullName };
}

async function fetchPages(request: RequestPage, home: Page, fullName: string | null, skip: QldtSkip): Promise<QldtLoginResult> {
  const result: QldtLoginResult = { fullName, adminClass: null, pages: null, pagesError: null };
  // Khi tải lỗi, vẫn còn trang gần nhất và VIEWSTATE của nó để đăng xuất.
  let current = home;
  try {
    current = await request(SCHEDULE);
    if (!current.$("table#gridRegistered").length) throw new QldtError("layout_changed");
    const scheduleHtml = current.html;

    let curriculumHtml: string | null = null;
    if (!skip.curriculum) {
      current = await request(CURRICULUM);
      if (!current.$("table#tblCourse, table:contains('Mã học phần')").length) {
        throw new QldtError("layout_changed");
      }
      curriculumHtml = current.html;
    }

    result.pages = { scheduleHtml, curriculumHtml };

    // Trang điểm chỉ dùng để đọc lớp hành chính (vd CT9C); không postback, không đọc điểm.
    // Lỗi ở đây không làm hỏng dữ liệu đã tải: lớp sẽ suy từ khóa.
    if (!skip.grades) try {
      current = await request(GRADES);
      result.fullName ??= current.$("#lblStudentName").text().trim() || null;
      result.adminClass = current.$("#lblAdminClass").text().trim() || null;
    } catch {
      result.adminClass = null;
    }
  } catch (error) {
    result.pagesError = asQldtError(error).code;
  } finally {
    try {
      await request(current.url, postback(current, LOGOUT));
    } catch {
      // Lỗi đăng xuất không làm mất kết quả đăng nhập và tải trang.
    }
  }
  return result;
}

export function createQldtClient(options: QldtOptions = {}): QldtClient {
  return {
    async loginAndFetch(studentCode, password, skip = {}) {
      try {
        const request = createSession(options);
        const { home, fullName } = await login(request, studentCode, password);
        return await fetchPages(request, home, fullName, skip);
      } catch (error) {
        throw asQldtError(error);
      }
    },
  };
}
