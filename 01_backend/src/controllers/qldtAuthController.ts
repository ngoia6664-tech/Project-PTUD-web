import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { createQldtClient, QldtError, type QldtClient } from "../services/qldtClient";
import { codeBlockedFor, hitIp, recordCodeFailure, tryLock, unlock } from "../services/qldtLoginLimiter";
import { syncQldtData } from "../services/qldtSync";
import { createQldtUser, emailExists, findUserByStudentCode, updateQldtUserInfo } from "../queries/userQueries";
import { hasRecentCurriculum } from "../queries/curriculumQueries";
import { toCohort } from "../utils/cohorts";
import { signAuthToken } from "./authControllers";

let client: QldtClient = createQldtClient();
// Test thay client giả (server qldt giả trên 127.0.0.1), code chạy thật không gọi hàm này
export function setQldtClientForTest(fake: QldtClient) {
  client = fake;
}

const STUDENT_CODE = /^[A-Z]{2}\d{6}$/;
const MAJOR_BY_PREFIX: Record<string, string> = { CT: "CNTT", AT: "ATTT", DT: "DTVT" };
// Năm nhập học = gốc + số khóa (CT9 -> 2024, AT18 -> 2021, DT5 -> 2022)
const YEAR_BASE: Record<string, number> = { CT: 2015, AT: 2003, DT: 2017 };

const fail = (res: Response, status: number, message: string, extra: object = {}) =>
  res.status(status).json({ message, ok: false, ...extra });

// POST /api/auth/qldt-login { studentCode, password }
// Mật khẩu chỉ nằm trong biến cục bộ của request này: không ghi DB/log, không trả về, không đưa vào JWT.
export async function qldtLogin(req: Request, res: Response) {
  const { studentCode, password } = req.body ?? {};
  const code = typeof studentCode === "string" ? studentCode.trim().toUpperCase() : "";
  if (!STUDENT_CODE.test(code) || typeof password !== "string" || password.length === 0 || password.length > 100) {
    return fail(res, 400, "Mã sinh viên (vd CT090304) hoặc mật khẩu không hợp lệ");
  }
  const prefix = code.slice(0, 2);
  if (!MAJOR_BY_PREFIX[prefix]) return fail(res, 400, "Chỉ hỗ trợ mã sinh viên CT, AT, DT");

  // Chặn theo IP (mọi lần gọi) và theo mã SV (lần sai)
  const ipWait = hitIp(req.ip ?? "unknown");
  const codeWait = codeBlockedFor(code);
  if (ipWait || codeWait) {
    return fail(res, 429, "Thử quá nhiều lần, vui lòng chờ rồi thử lại", { retryAfterSeconds: Math.max(ipWait, codeWait) });
  }
  if (!tryLock(code)) return fail(res, 409, "Mã sinh viên này đang được đăng nhập/đồng bộ, thử lại sau");

  try {
    // Tra user trước chỉ để chọn trang cần tải; lỗi 403/409 vẫn chỉ trả SAU khi qldt xác nhận mật khẩu
    const cohort = toCohort(prefix + Number(code.slice(2, 4)));
    let user = await findUserByStudentCode(code);
    const full = req.body?.full === true; // nút "Đồng bộ lại" luôn tải đủ
    const known = user?.auth_provider === "qldt";
    const skip = {
      curriculum: !full && known && (await hasRecentCurriculum(user.id, 30)),
      grades: !full && known && !!user.class_name && user.class_name !== cohort,
    };

    // 1) Đăng nhập qldt trước: sai thì dừng ở đây, KHÔNG tạo user
    let result;
    try {
      result = await client.loginAndFetch(code, password, skip);
    } catch (error) {
      const qldtCode = error instanceof QldtError ? error.code : "qldt_unavailable";
      if (qldtCode === "invalid_credentials") {
        recordCodeFailure(code);
        return fail(res, 401, "Mã sinh viên hoặc mật khẩu qldt không đúng");
      }
      if (qldtCode === "captcha_required") {
        return fail(res, 422, "qldt yêu cầu xác thực thêm (CAPTCHA), hãy đăng nhập trực tiếp trên qldt", { code: "captcha_required" });
      }
      return fail(res, 502, "Không kết nối được qldt, thử lại sau");
    }

    // 2) Tìm hoặc tạo user. Role luôn 'student', đặt cứng trong SQL
    if (user) {
      if (user.auth_provider !== "qldt") return fail(res, 409, "Mã sinh viên này đã gắn với tài khoản đăng nhập bằng email");
      if (user.role !== "student") return fail(res, 403, "Tài khoản này không đăng nhập bằng qldt được");
      if (user.status === "locked") return fail(res, 403, "Tài khoản đang bị khóa");
      user = await updateQldtUserInfo(user.id, result.fullName, result.adminClass);
    } else {
      const email = `${code.toLowerCase()}@actvn.edu.vn`;
      if (await emailExists(email)) return fail(res, 409, "Email trường của mã sinh viên này đã có tài khoản khác");
      user = await createQldtUser({
        student_code: code,
        full_name: result.fullName || code,
        email,
        // Hash của chuỗi ngẫu nhiên không ai biết: đăng nhập bằng email luôn thất bại
        password_hash: await bcrypt.hash(randomBytes(32).toString("hex"), 10),
        major: MAJOR_BY_PREFIX[prefix],
        class_name: result.adminClass || cohort || code.slice(0, 4),
        admission_year: YEAR_BASE[prefix] + Number(code.slice(2, 4)),
      });
    }

    // 3) Đồng bộ lịch + chương trình. Lỗi đồng bộ không làm đăng nhập thất bại
    const { sync, counts } = await syncQldtData(user.id, code, result);
    res.status(200).json({
      message: "Đăng nhập thành công",
      token: signAuthToken(user),
      user: { id: user.id, student_code: user.student_code, full_name: user.full_name, role: user.role },
      sync,
      counts,
    });
  } catch (error: any) {
    if (error?.code === "23505") return fail(res, 409, "Mã sinh viên hoặc email đã có tài khoản");
    // Chỉ log mã lỗi, không log body/mật khẩu
    console.error("[qldtLogin] lỗi", error?.code ?? error?.name);
    fail(res, 500, "Lỗi server");
  } finally {
    unlock(code);
  }
}
