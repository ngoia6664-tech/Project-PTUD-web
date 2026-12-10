import { Response, Request } from "express";
import { getUsers } from "../queries/adminQueries";
import { getUsersQuery } from "../schemas/admin.schema";
import z from "zod";
export async function getUsersControllers(req: Request, res: Response) {
  const result = getUsersQuery.safeParse(req.query); //Đưa hàng thật vào kiểm tra. Không bao giờ ném lỗi, luôn trả về một object kết quả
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
    console.log(error);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
