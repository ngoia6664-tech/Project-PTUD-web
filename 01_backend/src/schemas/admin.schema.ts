import z from "zod";
export const getUsersSchema = z.object({
  role: z.enum(["student", "admin"]).optional(), // enum là chỉ cho phép dữ liệu truyền vào theo 1 quy ước của mình , sai thì báo lỗi ngay
  status: z.enum(["active", "locked"]).optional(),
  search: z.string().trim().min(1).max(50).optional(),
});
export const updateStatusSchema = z.object({
  status: z.enum(["active", "locked"]),
});
export const verifyDocumentSchema = z.object({
  user_id: z.number().int().min(1).max(2147483647),
  id: z.number().int().min(1).max(2147483647),
  status: z.enum(["approved", "rejected"]),
});
export type verifyDocumentSchema = z.infer<typeof verifyDocumentSchema>;
export type getUsersSchema = z.infer<typeof getUsersSchema>;
export type updateStatusSchema = z.infer<typeof updateStatusSchema>;
