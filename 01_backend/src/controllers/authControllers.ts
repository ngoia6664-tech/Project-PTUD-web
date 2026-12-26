import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import {
  createUser,
  findUserByEmail,
  findUserById,
  findPasswordHashById,
  updateProfileById,
  updatePasswordHashById,
} from "../queries/userQueries";
type user = {
  student_code: string;
  full_name: string;
  email: string;
  password: string;
  major: string;
  class_name: string;
  admission_year: number;
};
// Ký JWT dùng chung cho đăng nhập thường và đăng nhập qldt (cùng payload, cùng hạn)
export function signAuthToken(user: {
  id: number;
  role: string;
  full_name: string;
}) {
  return jwt.sign(
    { id: user.id, role: user.role, full_name: user.full_name },
    process.env.JWT_SECRET!,
    {
      expiresIn: "1h",
    },
  );
}
export async function login(req: Request, res: Response) {
  // Lấy email và password của client gửi qua body
  const { email, password } = req.body ?? {};
  if (
    typeof email !== "string" ||
    email.trim() === "" ||
    typeof password !== "string" ||
    password.trim() === ""
  ) {
    res.status(400).json({ loi: "Thiếu email hoặc mật khẩu" });
    return;
  }
  try {
    // tìm kiếm dựa vào email
    const user = await findUserByEmail(email);

    // Tài khoản tạo từ qldt không có mật khẩu riêng: trả 401 như sai mật khẩu
    if (!user || user.auth_provider === "qldt") {
      res.status(401).json({ loi: "Email hoặc mật khẩu không chính xác" });
      return;
    }
    // đối chiếu mật khẩu và email với database
    const checkPassWord = await bcrypt.compare(password, user.password_hash);

    if (!checkPassWord) {
      // Bỏ email !== user.rows[0],email vì nếu email không có trong database thì user.rowcount =0 ở bước kiểm tra trước
      res.status(401).json({ loi: "Email hoặc mật khẩu không chính xác" });
      return;
    }
    //Check hết từ email đến mật khẩu sau đó kiểm tra trạng thái tài khoản
    if (user.status === "pending") {
      res.status(403).json({ loi: "Tài khoản đang chờ duyệt" });
      return;
    }
    if (user.status === "locked") {
      res.status(403).json({ loi: "Tài khoản đang bị khóa" });
      return;
    }

    //đúng hết thì phát token
    const token = signAuthToken(user);
    res.status(200).json({ message: "Đăng nhập thành công", token: token });
  } catch (error: any) {
    console.error("Lỗi database", error);
    res.status(500).json({ loi: "Lỗi server" });
  }
}
export async function getMe(req: Request, res: Response) {
  const id = res.locals.user.id;
  try {
    const user = await findUserById(id);
    if (!user) {
      res.status(401).json({ message: "không tìm thấy user", ok: true });
      return;
    }
    res.status(200).json({
      message: "Xác thực thành công ",
      ok: true,
      user: user,
    });
  } catch (error: any) {
    res.status(500).json({ message: "Lỗi server " + error.message, ok: false });
  }
}
// PUT /auth/profile: chỉ cho sửa full_name và phone, mọi trường khác trong body bị bỏ qua
export async function updateProfile(req: Request, res: Response) {
  const id = res.locals.user.id;
  const { full_name, phone } = req.body ?? {};
  const fullName = typeof full_name === "string" ? full_name.trim() : "";
  if (fullName.length < 2 || fullName.length > 100) {
    res
      .status(400)
      .json({ message: "Họ tên phải từ 2 đến 100 ký tự", ok: false });
    return;
  }
  // phone rỗng/không gửi -> null (xóa số); nếu có thì phải đúng dạng 0xxxxxxxxx
  let phoneValue: string | null = null;
  if (phone !== undefined && phone !== null && phone !== "") {
    if (typeof phone !== "string" || !/^0\d{9,10}$/.test(phone.trim())) {
      res.status(400).json({
        message: "Số điện thoại không hợp lệ (bắt đầu bằng 0, 10–11 số)",
        ok: false,
      });
      return;
    }
    phoneValue = phone.trim();
  }
  try {
    const user = await updateProfileById(id, fullName, phoneValue);
    if (!user) {
      res.status(401).json({ message: "không tìm thấy user", ok: false });
      return;
    }
    res.status(200).json({ message: "Đã cập nhật hồ sơ", ok: true, user });
  } catch (error: any) {
    console.error("Lỗi database", error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}

// PUT /auth/password: đổi mật khẩu, bắt buộc đúng mật khẩu hiện tại
export async function changePassword(req: Request, res: Response) {
  const id = res.locals.user.id;
  const { current_password, new_password } = req.body ?? {};
  if (
    typeof current_password !== "string" ||
    typeof new_password !== "string" ||
    current_password === ""
  ) {
    res.status(400).json({ message: "Dữ liệu nhập không hợp lệ", ok: false });
    return;
  }
  // bcrypt chỉ đọc 72 BYTE đầu (chữ có dấu chiếm 2–3 byte) nên đếm byte, không đếm ký tự
  if (new_password.length < 8 || Buffer.byteLength(new_password, "utf8") > 72) {
    res.status(400).json({
      message: "Mật khẩu mới phải từ 8 ký tự và không quá dài (tối đa 72 byte)",
      ok: false,
    });
    return;
  }
  if (new_password === current_password) {
    res
      .status(400)
      .json({ message: "Mật khẩu mới phải khác mật khẩu hiện tại", ok: false });
    return;
  }
  try {
    const hash = await findPasswordHashById(id);
    if (hash === undefined) {
      res.status(401).json({ message: "không tìm thấy user", ok: false });
      return;
    }
    if (!hash) {
      res
        .status(400)
        .json({ message: "Tài khoản này chưa đặt mật khẩu", ok: false });
      return;
    }
    if (!(await bcrypt.compare(current_password, hash))) {
      res
        .status(400)
        .json({ message: "Mật khẩu hiện tại không đúng", ok: false });
      return;
    }
    await updatePasswordHashById(id, await bcrypt.hash(new_password, 10));
    res.status(200).json({ message: "Đã đổi mật khẩu", ok: true });
  } catch (error: any) {
    console.error("Lỗi database", error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}

export async function register(req: Request, res: Response) {
  const {
    student_code,
    full_name,
    email,
    password,
    major,
    class_name,
    admission_year,
  } = req.body ?? {};
  const propertyStringUser = {
    student_code,
    full_name,
    email,
    password,
    major,
    class_name,
  } satisfies Record<string, string>;
  const Kiemtra = (obj: Record<string, any>) => {
    for (const key in obj) {
      const value = obj[key];
      if (typeof value !== "string" || value.trim() === "") {
        return false;
      }
    }
    return true;
  };
  if (!Kiemtra(propertyStringUser) || !Number.isInteger(admission_year)) {
    res.status(400).json({ message: "Dữ liệu nhập không hợp lệ", ok: false });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ loi: "Mật khẩu ít nhất 8 kí tự" });
    return;
  }
  try {
    const password_hash = await bcrypt.hash(password, 10);
    const user: user = await createUser({
      student_code: student_code,
      full_name: full_name,
      email: email,
      password_hash: password_hash,
      major: major,
      class_name: class_name,
      admission_year: admission_year,
    });
    res.status(201).json({
      message: "Tạo user thành công chờ admin duyệt tài khoản",
      ok: true,
      user: user,
    });
  } catch (err: any) {
    console.error("Lỗi DATABASE", err.message);
    if (err.code === "23514") {
      res.status(400).json({
        loi: "Dữ liệu vượt phạm vi cho phép (năm nhập học, ngành, ...)",
      });
      return;
    }
    if (err.code === "23505") {
      res.status(409).json({ loi: "Mã sinh viên hoặc email đã tồn tại" });
      return;
    }
    res.status(500).json({ loi: "Lỗi Server" });
  }
}
