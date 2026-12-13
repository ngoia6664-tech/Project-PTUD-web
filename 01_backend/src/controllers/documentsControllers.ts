import { Response, Request } from "express";
import {
  getDocuments,
  postDocument,
  updateDocument,
  deleteDocument,
  findDocumentByIdAndUser,
  saveDocuments,
  getMyDocuments,
  getDocumentsSaved,
} from "../queries/documentsQueries";
import {
  DocumentCategoryQuerySchema,
  DocumentSchema,
} from "../schemas/client.schema";
import z from "zod";
// === Lấy bài viết ===
// lấy toàn bộ approved
export async function getDocumentsControllers(req: Request, res: Response) {
  const user_id = res.locals.user.id;
  if (!Number.isInteger(user_id) || user_id < 1 || user_id > 2147483647) {
    res.status(400).json({ message: "User ID không hợp lệ", ok: false });
    return;
  }
  const rawCategory =
    typeof req.query.category === "string" && req.query.category.trim() === ""
      ? undefined
      : req.query.category;

  const parsedQuery = DocumentCategoryQuerySchema.safeParse({
    category: rawCategory,
  });

  if (!parsedQuery.success) {
    return res.status(400).json({
      message: "Category không hợp lệ",
      errors: parsedQuery.error.flatten(),
    });
  }
  const category = parsedQuery.data.category;
  const search =
    typeof req.query.search === "string" ? req.query.search.trim() : undefined;
  try {
    const documents = await getDocuments(category, search);
    res.status(200).json({
      message: "Lấy tài liệu thành công",
      ok: true,
      documents: documents,
    });
  } catch (err: any) {
    console.log("CATCH BẮT LỖI:" + err.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
// Lấy bài của mình
export async function getMyDocumentsControllers(req: Request, res: Response) {
  const user_id = res.locals.user.id;
  const status = req.query.status;
  if (!Number.isInteger(user_id) || user_id < 1 || user_id > 2147483647) {
    res.status(400).json({ message: "User ID không hợp lệ", ok: false });
    return;
  }
  if (
    status !== undefined &&
    status !== "approved" &&
    status !== "rejected" &&
    status !== "pending"
  ) {
    res.status(400).json({ message: "status gửi lên không hợp lệ", ok: false });
    return;
  }
  try {
    const listMyDocuments = await getMyDocuments(user_id, status);
    res.status(200).json({
      message: "Lấy bài viết thành công",
      ok: true,
      listMyDocuments: listMyDocuments,
    });
  } catch (error: any) {
    console.log("CATCH bắt lỗi" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
// lấy Bài đã save
export async function getDocumentsSavedControllers(
  req: Request,
  res: Response,
) {
  const user_id = res.locals.user.id;
  if (!Number.isInteger(user_id) || user_id < 1 || user_id > 2147483647) {
    res.status(400).json({ message: "User ID không hợp lệ", ok: false });
    return;
  }
  try {
    const listDocumentsSaved = await getDocumentsSaved(user_id as number);
    res.status(200).json({
      message: "Lấy bài viết thành công",
      ok: true,
      listDocumentsSave: listDocumentsSaved,
    });
  } catch (error: any) {
    console.log("CATCH bắt lỗi" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
export async function postDocumentControllers(req: Request, res: Response) {
  const user_id = res.locals.user.id;
  const result = DocumentSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({
      message: "Dữ liệu không hợp lệ",
      ok: false,
      errors: z.flattenError(result.error).fieldErrors,
    });
    return;
  }
  const data = result.data;
  if (!Number.isInteger(user_id) || user_id < 1 || user_id > 2147483647) {
    res.status(400).json({ message: "User ID không hợp lệ", ok: false });
    return;
  }
  try {
    const document = await postDocument(user_id, data);
    res.status(201).json({
      message: "Đăng tài liệu thành công , chờ phê duyệt",
      ok: true,
      document: document,
    });
  } catch (error: any) {
    console.log("CATCH bắt lỗi" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
export async function updateDocumentControllers(req: Request, res: Response) {
  const user_id = res.locals.user.id;
  const id = Number(req.params.id);
  const result = DocumentSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({
      message: "Dữ liệu không hợp lệ",
      ok: false,
      errors: z.flattenError(result.error).fieldErrors,
    });
    return;
  }
  const data = result.data;
  if (!Number.isInteger(user_id) || user_id < 1 || user_id > 2147483647) {
    res.status(400).json({ message: "User ID không hợp lệ", ok: false });
    return;
  }
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    res.status(400).json({ message: "ID không hợp lệ", ok: false });
    return;
  }
  try {
    const documentPending = await findDocumentByIdAndUser(
      id as number,
      user_id as number,
    );
    if (documentPending.rowCount === 0) {
      res.status(404).json({
        message: "Không thể sửa tài liệu của người khác",
        ok: false,
      });
      return;
    }
    if (documentPending.rows[0].status === "pending") {
      res.status(400).json({
        message: "Bài viết chờ duyệt không thể chỉnh sửa",
        ok: false,
      });
      return;
    }
    const document = await updateDocument(
      id as number,
      user_id as number,
      data,
    );
    res.status(200).json({
      message: "cập nhật tài liệu thành công ",
      ok: true,
      document: document,
    });
  } catch (error: any) {
    console.log("CATCH bắt lỗi :" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
export async function deleteDocumentControllers(req: Request, res: Response) {
  const user_id = res.locals.user.id;
  const id = Number(req.params.id);
  if (!Number.isInteger(user_id) || user_id < 1 || user_id > 2147483647) {
    res.status(400).json({ message: "User ID không hợp lệ", ok: false });
    return;
  }
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    res.status(400).json({ message: "User ID không hợp lệ", ok: false });
    return;
  }
  try {
    const documentPending = await findDocumentByIdAndUser(
      id as number,
      user_id as number,
    );
    if (documentPending.rowCount === 0) {
      res.status(404).json({
        message:
          "Không thể xóa tài liệu của người khác hoặc tài liệu không tồn tại",
        ok: false,
      });
      return;
    }
    if (documentPending.rows[0].status === "pending") {
      res.status(400).json({
        message: "Bài viết chờ duyệt không thể xóa",
        ok: false,
      });
      return;
    }
    const document = await deleteDocument(user_id as number, id as number);
    res.status(204).end();
  } catch (error: any) {
    console.log("CATCH bắt lỗi :" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
// Lưu vào kho của tôi
export async function saveDocumentsControllers(req: Request, res: Response) {
  const user_id = res.locals.user.id;
  const id = Number(req.params.id);
  if (!Number.isInteger(user_id) || user_id < 1 || user_id > 2147483647) {
    res.status(400).json({ message: "User ID không hợp lệ", ok: false });
    return;
  }
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    res.status(400).json({ message: "ID không hợp lệ", ok: false });
    return;
  }
  const { save } = req.body ?? undefined;
  if (typeof save !== "boolean") {
    console.log(save);
    res
      .status(400)
      .json({ message: "Dữ liệu gửi lên không hợp lệ", ok: false });
    return;
  }
  // không thể lưu bài viết khác apporve
  const documentCheck = await findDocumentByIdAndUser(id);
  if (documentCheck.rowCount === 0) {
    res
      .status(404)
      .json({ message: `Không tìm thấy bài viết có ID là ${id}`, ok: false });
    return;
  }
  if (documentCheck.rows[0].status !== "approved") {
    if (documentCheck.rows[0].user_id === user_id) {
      res.status(400).json({
        message: "Không thể lưu bài viết của mình có trạng thái khác approved",
        ok: false,
      });
      return;
    }
    res.status(404).json({
      message: "Không thể lưu bài viết có trạng thái khác approved",
      ok: false,
    });
    return;
  }

  try {
    const document = await saveDocuments(user_id, id, save);
    res.status(200).json({
      message: "lưu bài viết thành công",
      ok: true,
      document: document,
    });
  } catch (error: any) {
    console.log(error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
