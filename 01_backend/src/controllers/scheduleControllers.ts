import { Response, Request } from "express";
import {
  getSchedules,
  addSchedules,
  updateSchedules,
  deleteSchedules,
} from "../queries/scheduleQueries";
//hàm lấy toàn bộ
export async function getSchedulesControllers(req: Request, res: Response) {
  // const user_id = res.locals.user.id
  const user_id = Number(req.query.user_id);
  try {
    const schedule = await getSchedules(user_id as number);
    res.status(200).json({
      message: "Lấy dữ liệu thành công",
      ok: true,
      schedule: schedule,
    });
  } catch (error: any) {
    console.error("CATCH bắt lỗi:" + error.message);
    res.status(500).json({ message: "Lấy dữ liệu thất bại", ok: false });
  }
}
//hàm thêm
type schedule = {
  subject: string;
  room: string;
  start_period: number;
  end_period: number;
  day_of_week: number;
  valid_from: Date;
  valid_to: Date;
  note?: string | undefined;
};
export async function addSchedulesControllers(req: Request, res: Response) {
  const id = Number(req.query.user_id);
  const data: schedule = req.body ?? {};
  console.log(data);
  if (!data || typeof data !== "object") {
    res
      .status(400)
      .json({ message: "Dữ liệu truyền vào phải là object", ok: false });
    return;
  }
  try {
    const schedule = await addSchedules(id, data);
    res.status(200).json({
      message: "Thêm lịch học thành công",
      ok: true,
      schedule: schedule,
    });
  } catch (error: any) {
    console.error("catch bắt lỗi" + error);
    if (error.code === "23505") {
      res.status(409).json({
        message: "Lịch học đã bị trùng hoặc có lịch học khác ở thời gian đó",
        ok: false,
      });
      return;
    }
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
//hàm cập nhật
export async function updateSchedulesControllers(req: Request, res: Response) {
  const user_id = Number(req.query.user_id);
  const id = Number(req.body.id) ?? undefined;
  const data = req.body ?? {};
  console.log(`USER_ID: ${user_id} , ID:${id} , DATA:${data}`);

  if (!data || typeof data !== "object") {
    res
      .status(400)
      .json({ message: "Dữ liệu truyền vào phải là object", ok: false });
    return;
  }
  try {
    const schedule = await updateSchedules(id, user_id, data);
    res.status(200).json({
      message: "Cập nhật dữ liệu thành công",
      ok: true,
      schedule: schedule,
    });
  } catch (error: any) {
    console.error("CATCH bắt lỗi:" + error.message);
    res.status(500).json({ message: "Lỗi server ", ok: false });
  }
}
//hàm xóa
export async function deleteSchedulesControllers(req: Request, res: Response) {
  const user_id = Number(req.query.user_id);
  const id = Number(req.body.id) ?? undefined; // vì lấy id trong body nên là client phải gửi body , nên xử lí sao??
  try {
    const kq = await deleteSchedules(id, user_id);
    if (!kq) {
      res.status(400).json({ message: "Không có lịch để xóa", ok: false });
      return;
    }
    res.status(200).json({ message: "Xóa lịch thành công", ok: true, id: id }); // ban đầu em để 204 nhưng 204 mặc định gửi chuỗi rỗng
  } catch (error: any) {
    console.error("CATCH bắt lỗi :" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
