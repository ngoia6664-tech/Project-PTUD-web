import { Response, Request } from "express";
import { isSyncRunning, syncNews } from "../services/newsSync";
import { getAdminNewsList, setNewsVisibility } from "../queries/newsQueries";

// POST /api/admin/news/sync: tải tin mới từ 4 nguồn của trường (mất khoảng 40–50 giây)
export async function syncNewsController(req: Request, res: Response) {
  if (isSyncRunning()) {
    res.status(409).json({ ok: false, message: "Đang đồng bộ, vui lòng đợi lần trước xong" });
    return;
  }
  try {
    const result = await syncNews();
    res.status(200).json({ ok: true, message: "Đồng bộ tin xong", result });
  } catch (error: any) {
    console.error("CATCH đồng bộ tin:", error.message);
    res.status(500).json({ ok: false, message: "Lỗi server khi đồng bộ tin" });
  }
}

// GET /api/admin/news?limit=: danh sách tin cho admin (cả tin đã ẩn)
export async function getAdminNewsController(req: Request, res: Response) {
  let limit = 100; // mặc định
  if (req.query.limit !== undefined) {
    limit = Number(req.query.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
      res.status(400).json({ ok: false, message: "limit phải là số nguyên từ 1 đến 200" });
      return;
    }
  }
  try {
    const news = await getAdminNewsList(limit);
    res.status(200).json({ ok: true, message: "Lấy danh sách tin thành công", news });
  } catch (error: any) {
    console.error("CATCH lấy tin admin:", error.message);
    res.status(500).json({ ok: false, message: "Lỗi server" });
  }
}

// PATCH /api/admin/news/:id/visibility  body { is_visible: boolean }
export async function setNewsVisibilityController(req: Request, res: Response) {
  const id = Number(req.params.id);
  // cột id là INTEGER 32 bit nên giới hạn trên là 2147483647
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    res.status(400).json({ ok: false, message: "ID không hợp lệ" });
    return;
  }
  const isVisible = req.body?.is_visible;
  if (typeof isVisible !== "boolean") {
    res.status(400).json({ ok: false, message: "is_visible phải là true hoặc false" });
    return;
  }
  try {
    const news = await setNewsVisibility(id, isVisible);
    if (!news) {
      res.status(404).json({ ok: false, message: `Không tìm thấy tin có id ${id}` });
      return;
    }
    res.status(200).json({ ok: true, message: "Cập nhật trạng thái tin thành công", news });
  } catch (error: any) {
    console.error("CATCH ẩn/hiện tin:", error.message);
    res.status(500).json({ ok: false, message: "Lỗi server" });
  }
}
