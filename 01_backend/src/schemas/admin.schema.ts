import z from "zod";
export const getUsersQuery = z.object({
  role: z.enum(["student", "admin"]).optional(), // enum là chỉ cho phép dữ liệu truyền vào theo 1 quy ước của mình , sai thì báo lỗi ngay
  status: z.enum(["active", "locked"]).optional(),
  search: z.string().trim().min(1).max(50).optional(),
});
export type getUsersQuery = z.infer<typeof getUsersQuery>;
