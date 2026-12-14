import { Response, Request } from "express";
import {
  getDocumentsSchema,
  verifyDocumentSchema,
} from "../schemas/admin.schema";
import z from "zod";
import {
  getDocumentsAdmin,
  verifyDocumentsAdmin,
} from "../queries/adminDocumentsQueries";
import { findDocumentByIdAndUser } from "../queries/documentsQueries";
// lấy người dùng
export async function getDocumentsAdminControllers(
  req: Request,
  res: Response,
) {
  const result = getDocumentsSchema.safeParse(req.query);
  if (!result.success) {
    res.status(400).json({
      ok: false,
      message: "Kiểu dữ liệu gửi lên không hợp lệ",
      error: z.flattenError(result.error).fieldErrors,
    });
    return;
  }
  const { userId, category, status, search } = result.data;
  // thêm 1 ca kiểm tra vùng
  if (Number(userId) < 1 || Number(userId) > 2147483647) {
    res
      .status(400)
      .json({ message: "UserId tìm kiếm không hợp lệ", ok: false });
    return;
  }
  try {
    const document = await getDocumentsAdmin(userId, category, status, search);
    res.status(200).json({
      message: "Lấy tài liệu thành công",
      ok: true,
      document: document,
    });
  } catch (err: any) {
    console.log(err.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
export async function updateDocumentStatusController(
  req: Request,
  res: Response,
) {
  const result = verifyDocumentSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({
      ok: false,
      message: "Kiểu dữ liệu gửi lên không hợp lệ",
      error: z.flattenError(result.error).fieldErrors,
    });
    return;
  }
  const { status, reject_reason } = result.data;
  const documentId = Number(req.params.id);
  if (
    !Number.isInteger(documentId) ||
    Number(documentId) < 1 ||
    Number(documentId) > 2147483647
  ) {
    res.status(400).json({ message: "DocumentId không hợp lệ", ok: false });
    return;
  }
  try {
    const findDocumentById = await findDocumentByIdAndUser(documentId);
    if (findDocumentById.rowCount === 0) {
      res
        .status(404)
        .json({ message: "Không tìm thấy tài liệu của ID trên", ok: false });
      return;
    }
    const verifyDocument = await verifyDocumentsAdmin(
      documentId,
      status,
      reject_reason,
    );
    if (!verifyDocument) {
      res
        .status(409)
        .json({ message: "Không có tài liệu có ID đã gửi ", ok: false });
      return;
    }
    res.status(200).json({
      message: "Cập nhật trạng thái tài liệu thành công",
      ok: true,
      document: verifyDocument,
    });
  } catch (err: any) {
    console.log(err.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
