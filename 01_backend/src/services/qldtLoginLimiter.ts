// Chặn lạm dụng đăng nhập qldt, lưu trong bộ nhớ.
// shortcut: chỉ đúng cho 1 server (nhiều server hoặc restart thì đếm lại từ 0); khi chạy nhiều server thì chuyển sang Redis/DB.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_IP_CALLS = 10; // mọi lần gọi của 1 IP trong 15 phút (kể cả đúng)
const MAX_CODE_FAILS = 5; // lần SAI mật khẩu của 1 mã SV trong 15 phút
const MAX_KEYS = 10_000; // chặn Map phình mãi khi bị quét nhiều IP

type Entry = { count: number; resetAt: number };
const ipCalls = new Map<string, Entry>();
const codeFails = new Map<string, Entry>();
const running = new Set<string>(); // mã SV đang được đăng nhập (chống chạy trùng)

// Xóa mục hết hạn; vẫn quá nhiều thì bỏ mục cũ nhất (Map giữ thứ tự thêm vào)
function sweep(map: Map<string, Entry>, now: number) {
  if (map.size < 500) return;
  for (const [key, entry] of map) if (entry.resetAt <= now) map.delete(key);
  while (map.size > MAX_KEYS) map.delete(map.keys().next().value as string);
}

function activeEntry(map: Map<string, Entry>, key: string, now: number) {
  const entry = map.get(key);
  return entry && entry.resetAt > now ? entry : undefined;
}

const waitSeconds = (entry: Entry, now: number) => Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

// Ghi nhận 1 lần gọi của IP. Trả 0 nếu cho qua, ngược lại trả số giây phải chờ.
export function hitIp(ip: string, now = Date.now()): number {
  sweep(ipCalls, now);
  const entry = activeEntry(ipCalls, ip, now);
  if (!entry) {
    ipCalls.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return 0;
  }
  if (entry.count >= MAX_IP_CALLS) return waitSeconds(entry, now);
  entry.count++;
  return 0;
}

// Mã SV đã sai đủ số lần chưa? Trả 0 nếu chưa, ngược lại số giây phải chờ.
export function codeBlockedFor(code: string, now = Date.now()): number {
  const entry = activeEntry(codeFails, code, now);
  return entry && entry.count >= MAX_CODE_FAILS ? waitSeconds(entry, now) : 0;
}

// Chỉ gọi khi qldt báo invalid_credentials
export function recordCodeFailure(code: string, now = Date.now()) {
  sweep(codeFails, now);
  const entry = activeEntry(codeFails, code, now);
  if (entry) entry.count++;
  else codeFails.set(code, { count: 1, resetAt: now + WINDOW_MS });
}

// Trả false nếu mã SV này đang chạy dở
export function tryLock(code: string): boolean {
  if (running.has(code)) return false;
  running.add(code);
  return true;
}
export function unlock(code: string) {
  running.delete(code);
}

// Dùng cho test
export function resetQldtLimiter() {
  ipCalls.clear();
  codeFails.clear();
  running.clear();
}
