import z from "zod";
export const getUsersSchema = z.object({
  role: z.enum(["student", "admin"]).optional(), // enum là chỉ cho phép dữ liệu truyền vào theo 1 quy ước của mình , sai thì báo lỗi ngay
  status: z.enum(["active", "locked", "pending"]).optional(),
  search: z.string().trim().min(1).max(50).optional(),
});
export const updateStatusUsersSchema = z.object({
  status: z.enum(["active", "locked", "pending"]),
});
export const verifyDocumentSchema = z
  .object({
    status: z.enum(["approved", "rejected", "pending"]),
    reject_reason: z.string().trim().min(1).max(150).optional(),
  })
  .refine((v) => v.status !== "rejected" || v.reject_reason !== undefined, {
    path: ["reject_reason"],
    message: "Cần nhập lý do khi từ chối",
  })
  .transform((val) => ({
    ...val,
    reject_reason: val.status === "rejected" ? val.reject_reason : undefined,
  }));
export const getDocumentsSchema = z.object({
  userId: z.coerce.number().int().positive().optional(),
  category: z
    .enum(["it", "security", "electronics", "general", "other"])
    .optional(),
  status: z.enum(["pending", "approved", "rejected"]).optional(),
  search: z.string().trim().max(150).optional(),
});
export type getDocumentsSchema = z.infer<typeof getDocumentsSchema>;
export type verifyDocumentSchema = z.infer<typeof verifyDocumentSchema>;
export type getUsersSchema = z.infer<typeof getUsersSchema>;
export type updateStatusUsersSchema = z.infer<typeof updateStatusUsersSchema>;
