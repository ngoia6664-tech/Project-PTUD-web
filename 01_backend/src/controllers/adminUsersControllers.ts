import { Response, Request } from "express";
import {
  deleteUserRegister,
  getUsers,
  updateUserStatus,
} from "../queries/adminUsersQueries";
import {
  getUsersSchema,
  updateStatusUsersSchema,
} from "../schemas/admin.schema";
import z from "zod";
import { findUserById } from "../queries/userQueries";
// lấy user
export async function getUsersController(req: Request, res: Response) {
  const result = getUsersSchema.safeParse(req.query); //Đưa hàng thật vào kiểm tra. Không bao giờ ném lỗi, luôn trả về một object kết quả
  if (!result.success) {
    res.status(400).json({
      ok: false,
      message: "tham số không hợp lệ",
      errors: z.flattenError(result.error).fieldErrors, //Biến error thành dạng dễ đọc: { role: ["Invalid option..."] }, tức mỗi tên trường kèm danh sách lỗi
    });
    return;
  }
  const { role, status, search } = result.data;
  try {
    const users = await getUsers(role, status, search);
    res
      .status(200)
      .json({ message: "Lấy kết quả user thành công", ok: true, users: users });
  } catch (error: any) {
    console.log(error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
// update status
export async function updateUserStatusController(req: Request, res: Response) {
  const result = updateStatusUsersSchema.safeParse(req.body); // trên params luôn là string phải xử lí như nào
  const id = Number(req.params.id);
  if (!result.success) {
    res.status(400).json({
      ok: false,
      message: "Tham số không hợp lệ",
      errors: z.flattenError(result.error).fieldErrors,
    });
    return;
  }
  const status = result.data.status;
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    // trong postgres kiểu interger là số nguyên có 32 bit dấu vì vậy số lượng có thể chấp nhận là 2^32-1
    res.status(400).json({ message: "ID truyền vào không hợp lệ", ok: false });
    return;
  }
  const checkRole = await findUserById(id);
  if (!checkRole) {
    res
      .status(404)
      .json({ message: `Không có tìm thấy user có id :${id}`, ok: false });
    return;
  }
  if (checkRole.role === "admin") {
    res.status(403).json({
      message: "Không thể thay đổi trạng thái của tài khoản admin",
      ok: false,
    });
    return;
  }
  try {
    const user = await updateUserStatus(id, status);
    if (!user) {
      // user có thật, nhưng trạng thái hiện tại không cho phép chuyển sang trạng thái này
      res.status(409).json({
        message: `Không thể chuyển từ trạng thái'`,
        ok: false,
      });
      return;
    }
    res.status(200).json({
      message: "Cập nhật status của user thành công",
      ok: true,
      user: user,
    });
  } catch (error: any) {
    console.log(error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
export async function deleteUsersRegisterControllers(
  req: Request,
  res: Response,
) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    // trong postgres kiểu interger là số nguyên có 32 bit dấu vì vậy số lượng có thể chấp nhận là 2^32-1
    res.status(400).json({ message: "ID truyền vào không hợp lệ", ok: false });
    return;
  }
  const checkUser = await findUserById(id);
  if (!checkUser) {
    res.status(404).json({ message: "Tài khoản không tồn tại", ok: false });
    return;
  }
  if (checkUser.role === "admin") {
    res
      .status(403)
      .json({ message: "Không thể xóa tài khoản admin", ok: false });
    return;
  }
  if (checkUser.status !== "pending") {
    res
      .status(409)
      .json({ message: "Chỉ xóa được tài khoản đang chờ duyệt", ok: false });
    return;
  }
  try {
    const user = await deleteUserRegister(id);
    if (!user) {
      res.status(409).json({
        message: "tài khoản vừa đổi trạng thái không xóa được",
        ok: false,
      });
      return;
    }
    res.status(204).end();
  } catch (error: any) {
    console.log("CACTH bắt lỗi" + error.message);
    throw error;
  }
}
