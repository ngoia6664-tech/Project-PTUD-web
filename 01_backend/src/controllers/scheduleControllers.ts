import { Response, Request } from "express";
import {
  getSchedules,
  addSchedules,
  updateSchedules,
  deleteSchedules,
  findConflicts,
} from "../queries/scheduleQueries";
import { id } from "zod/locales";
//hàm lấy toàn bộ
export async function getSchedulesControllers(req: Request, res: Response) {
  const user_id = res.locals.user.id;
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

export async function addSchedulesControllers(req: Request, res: Response) {
  const user_id = res.locals.user.id;
  const data = req.body ?? {};
  if (!data || typeof data !== "object") {
    res
      .status(400)
      .json({ message: "Dữ liệu truyền vào phải là object", ok: false });
    return;
  }
  try {
    const conflicts = await findConflicts(user_id, data);
    if (conflicts.length > 0) {
      res.status(400).json({
        message: "Lịch bạn gửi lên đã bị trùng thời gian",
        ok: false,
        conflicts: conflicts,
      });
      return;
    }
    const schedule = await addSchedules(user_id, data);
    res.status(201).json({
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
  const user_id = res.locals.user.id;
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ message: "id không hợp lệ", ok: false });
    return;
  }
  const data = req.body ?? {};
  if (!data || typeof data !== "object") {
    res
      .status(400)
      .json({ message: "Dữ liệu truyền vào phải là object", ok: false });
    return;
  }
  try {
    const conflicts = await findConflicts(user_id, data, id);
    if (conflicts.length > 0) {
      res.status(409).json({
        message: "Lịch cập nhật bị trùng với lịch đang có",
        ok: false,
        conflicts: conflicts,
      });
      return;
    }
    const schedule = await updateSchedules(id, user_id, data);
    if (!schedule) {
      res.status(404).json({ message: "Không tìm thấy lịch học", ok: false });
      return;
    }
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
  const user_id = res.locals.user.id;
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ message: "id không hợp lệ", ok: false });
    return;
  }
  try {
    const kq = await deleteSchedules(id, user_id);
    if (!kq) {
      res.status(404).json({ message: "Không có lịch để xóa", ok: false });
      return;
    }
    res.status(200).json({ message: "Xóa lịch thành công", ok: true, id: id }); // ban đầu em để 204 nhưng 204 mặc định gửi chuỗi rỗng
  } catch (error: any) {
    console.error("CATCH bắt lỗi :" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
