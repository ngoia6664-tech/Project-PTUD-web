import type { Request, Response } from "express";
import { parseSchedule } from "../services/scheduleParser";
import {
  replaceClassSchedules,
  getClassSchedules,
  deleteClassSchedules,
  countManualOverlaps,
} from "../queries/classScheduleQueries";

// "YYYY-MM-DD" và là ngày có thật (loại 2027-02-31)
function isValidDate(text: unknown): text is string {
  if (typeof text !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const d = new Date(text + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === text;
}

export async function importScheduleController(req: Request, res: Response) {
  const userId = res.locals.user.id;
  const { content } = req.body ?? {};
  if (typeof content !== "string" || content.trim() === "") {
    res.status(400).json({ message: "Nội dung không hợp lệ", ok: false });
    return;
  }
  if (content.length > 500_000) {
    res.status(400).json({ message: "Nội dung quá lớn (tối đa 500 KB)", ok: false });
    return;
  }
  const { sessions, skipped } = parseSchedule(content);
  if (sessions.length === 0) {
    res.status(400).json({
      message:
        "Không đọc được buổi học nào. Hãy mở trang Thời khóa biểu (kiểu: Hiển thị theo học phần) rồi Ctrl+A, Ctrl+C",
      ok: false,
    });
    return;
  }
  // Một học kỳ thật chỉ vài chục buổi; chặn số lớn để câu INSERT không vượt giới hạn tham số của Postgres
  if (sessions.length > 2000) {
    res.status(400).json({ message: "Quá nhiều buổi học trong nội dung dán (tối đa 2000)", ok: false });
    return;
  }
  try {
    await replaceClassSchedules(userId, sessions);
    // Lịch trường vẫn lưu; chỉ báo số buổi nhập tay bị trùng để sinh viên tự sửa
    const manualConflicts = await countManualOverlaps(userId);
    res.status(200).json({
      message: manualConflicts
        ? `Nhập lịch học thành công. Có ${manualConflicts} buổi nhập tay trùng với lịch trường, hãy sửa hoặc xóa.`
        : "Nhập lịch học thành công",
      manualConflicts,
      ok: true,
      inserted: sessions.length,
      skipped: skipped,
    });
  } catch (error: any) {
    console.log("CATCH Controller bắt lỗi:" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}

export async function getScheduleController(req: Request, res: Response) {
  const userId = res.locals.user.id;
  const { from, to } = req.query;
  if (from !== undefined && !isValidDate(from)) {
    res.status(400).json({ message: "from phải có dạng YYYY-MM-DD", ok: false });
    return;
  }
  if (to !== undefined && !isValidDate(to)) {
    res.status(400).json({ message: "to phải có dạng YYYY-MM-DD", ok: false });
    return;
  }
  try {
    const sessions = await getClassSchedules(userId, from as string | undefined, to as string | undefined);
    res.status(200).json({ message: "Lấy lịch học thành công", ok: true, sessions: sessions });
  } catch (error: any) {
    console.log("CATCH Controller bắt lỗi:" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}

// DELETE /api/schedule            → xóa hết
// DELETE /api/schedule?from=&to=  → chỉ xóa một kỳ (buổi nằm gọn trong khoảng)
export async function deleteScheduleController(req: Request, res: Response) {
  const userId = res.locals.user.id;
  const { from, to } = req.query;
  if ((from !== undefined || to !== undefined) && !(isValidDate(from) && isValidDate(to) && from <= to)) {
    res.status(400).json({ message: "from/to phải đi cùng nhau, dạng YYYY-MM-DD và from <= to", ok: false });
    return;
  }
  try {
    const deleted = await deleteClassSchedules(userId, from as string | undefined, to as string | undefined);
    res.status(200).json({ message: "Đã xóa lịch học", ok: true, deleted: deleted });
  } catch (error: any) {
    console.log("CATCH Controller bắt lỗi:" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
