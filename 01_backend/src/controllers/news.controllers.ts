import { Response, Request } from "express";
import { getNews } from "../queries/newsQuerries";
export async function getNewsControllers(req: Request, res: Response) {
  const id = Number(req.query.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ message: "ID không hợp lệ", ok: false });
    return;
  }
  try {
    const news = await getNews(id);
    res
      .status(200)
      .json({ message: "Lấy bài viết thành công", ok: true, news: news });
  } catch (error: any) {
    console.log("CATCH bắt lỗi :" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false }); // khi await ở trên ném lỗi
  }
}
