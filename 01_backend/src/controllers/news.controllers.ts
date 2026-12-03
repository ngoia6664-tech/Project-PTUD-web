import { Response, Request } from "express";
import {
  getIdNews,
  getListNews,
  getNewsState,
  savedMarkedNews,
} from "../queries/newsQuerries";
export async function getIdNewsControllers(req: Request, res: Response) {
  const id = Number(req.query.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ message: "ID không hợp lệ", ok: false });
    return;
  }
  try {
    const news = await getIdNews(id);
    if (!news) {
      res.status(404).json({ message: "Không có bài viết phù hợp", ok: false });
      return;
    }
    res
      .status(200)
      .json({ message: "Lấy bài viết thành công", ok: true, news: news });
  } catch (error: any) {
    console.log("CATCH bắt lỗi :" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false }); // khi await ở trên ném lỗi
  }
}
export async function getListNewsControllers(req: Request, res: Response) {
  const category = req.query.category;
  if (category !== undefined && typeof category !== "string") {
    res.status(400).json({
      message: "tiêu đề phải là chữ",
      ok: false,
      listNews: [],
    });
    return;
  }
  let limit: number | undefined;
  if (req.query.limit !== undefined) {
    limit = Number(req.query.limit);
    //nếu limit không phải number báo lỗi luôn
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      res.status(400).json({
        message: "số lượng tin tức phải là số nguyên từ 1 đến 50 ",
        ok: false,
        listNews: [],
      });
      return;
    }
  }
  try {
    const listNews = await getListNews(category, limit);
    if (listNews.length === 0) {
      res.status(200).json({
        message: "Không có danh sách theo yêu cầu",
        ok: true,
        listNews: [],
      });
      return;
    }
    res.status(200).json({
      message: "Lấy kết quả thành công",
      listNews: listNews,
      ok: true,
    });
  } catch (error: any) {
    console.log("LỖI ở đây:" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false, listNews: [] });
  }
}
export async function savedMarkedNewsControllers(req: Request, res: Response) {
  const { property, value, news_id } = req.body ?? {};
  const user_id = res.locals.user.id;
  if (!Number.isInteger(news_id)) {
    res.status(400).json({ message: "news id không hợp lệ", ok: false });
    return;
  }
  if (property !== "saved" && property !== "marked") {
    res.status(400).json({ message: "property không hợp lệ", ok: false });
    return;
  }
  if (typeof value !== "boolean") {
    res
      .status(400)
      .json({ message: "Giá trị truyền vào không hợp lệ", ok: false });
    return;
  }
  try {
    const kq = await savedMarkedNews(
      user_id as number,
      news_id as number,
      property as "saved" | "marked",
      value as boolean,
    );
    res
      .status(200)
      .json({ message: "sửa trường thành công ", ok: true, news: kq });
  } catch (error: any) {
    console.error("CATCH controller bắt lỗi:" + error.message);
    if (error.code === "23503") {
      res.status(404).json({
        message: "Không tìm thấy bài viết",
        ok: false,
      });
      return;
    }
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
export async function getNewsStateController(req: Request, res: Response) {
  const user_id = res.locals.user.id;
  try {
    const newsState = await getNewsState(user_id as number);
    res.status(200).json({
      message: "Lấy trạng thái bài viết thành công",
      ok: true,
      newsState: newsState,
    });
  } catch (err: any) {
    console.error("CATCH controller bắt lỗi" + err.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
