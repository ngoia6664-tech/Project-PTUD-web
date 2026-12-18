import type { Request, Response } from "express";
import {
  getAllClassNotices,
  insertClassNotice,
  deleteClassNotice,
  getNoticesForStudent,
} from "../queries/classNoticeQueries";

const NOTICE_TYPES = ["cancel", "room_change", "makeup"];

// "YYYY-MM-DD" và là ngày có thật (loại 2027-02-31)
function isValidDate(text: unknown): text is string {
  if (typeof text !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const d = new Date(text + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === text;
}

// Chuỗi bỏ khoảng trắng đầu/cuối; null nếu không phải chuỗi
function cleanText(value: unknown): string | null {
  return typeof value === "string" ? value.trim() : null;
}

// Tiết học: số nguyên 1..16; trả undefined nếu không hợp lệ, null nếu không gửi
function parsePeriod(value: unknown): number | null | undefined {
  if (value === undefined || value === null || value === "") return null;
  return Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 16
    ? (value as number)
    : undefined;
}

function badRequest(res: Response, message: string) {
  res.status(400).json({ message: message, ok: false });
}

export async function getAdminClassNoticesController(_req: Request, res: Response) {
  try {
    const notices = await getAllClassNotices();
    res.status(200).json({ message: "Lấy danh sách thông báo thành công", ok: true, notices: notices });
  } catch (error: any) {
    console.log("CATCH Controller bắt lỗi:" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}

export async function createClassNoticeController(req: Request, res: Response) {
  const body = req.body ?? {};
  const className = cleanText(body.class_name);
  const subjectName = cleanText(body.subject_name);
  const noticeType = body.notice_type;
  const room = cleanText(body.room ?? "") || null;
  const note = cleanText(body.note ?? "") || null;
  const start = parsePeriod(body.start_period);
  const end = parsePeriod(body.end_period);

  if (!className || className.length > 50) return badRequest(res, "Lớp phải có 1–50 ký tự");
  if (!subjectName || subjectName.length > 200) return badRequest(res, "Môn học phải có 1–200 ký tự");
  if (typeof noticeType !== "string" || !NOTICE_TYPES.includes(noticeType)) {
    return badRequest(res, "Loại thông báo không hợp lệ");
  }
  if (!isValidDate(body.notice_date)) return badRequest(res, "Ngày phải có dạng YYYY-MM-DD");
  if (start === undefined || end === undefined) return badRequest(res, "Tiết học phải là số từ 1 đến 16");
  if ((start === null) !== (end === null)) return badRequest(res, "Cần nhập đủ tiết bắt đầu và tiết kết thúc");
  if (start !== null && end !== null && end < start) return badRequest(res, "Tiết kết thúc phải từ tiết bắt đầu trở đi");
  if (body.room != null && typeof body.room !== "string") return badRequest(res, "Phòng không hợp lệ");
  if (body.note != null && typeof body.note !== "string") return badRequest(res, "Ghi chú không hợp lệ");
  if (room && room.length > 50) return badRequest(res, "Phòng tối đa 50 ký tự");
  if (note && note.length > 500) return badRequest(res, "Ghi chú tối đa 500 ký tự");
  if (noticeType === "makeup" && (start === null || !room)) return badRequest(res, "Học bù cần có tiết và phòng");
  if (noticeType === "room_change" && !room) return badRequest(res, "Đổi phòng cần có phòng mới");

  try {
    const notice = await insertClassNotice(res.locals.user.id, {
      class_name: className,
      subject_name: subjectName,
      notice_type: noticeType,
      notice_date: body.notice_date,
      start_period: start,
      end_period: end,
      room: room,
      note: note,
    });
    res.status(201).json({ message: "Đã tạo thông báo", ok: true, notice: notice });
  } catch (error: any) {
    console.log("CATCH Controller bắt lỗi:" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}

export async function deleteClassNoticeController(req: Request, res: Response) {
  const id = Number(req.params.id);
  // cột id là INTEGER 32 bit
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) return badRequest(res, "ID không hợp lệ");
  try {
    const deleted = await deleteClassNotice(id);
    if (!deleted) {
      res.status(404).json({ message: "Không tìm thấy thông báo", ok: false });
      return;
    }
    res.status(200).json({ message: "Đã xóa thông báo", ok: true });
  } catch (error: any) {
    console.log("CATCH Controller bắt lỗi:" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}

// Sinh viên chỉ xem thông báo của lớp mình (lớp lấy từ DB theo token)
export async function getMyClassNoticesController(_req: Request, res: Response) {
  try {
    const notices = await getNoticesForStudent(res.locals.user.id);
    res.status(200).json({ message: "Lấy thông báo lớp thành công", ok: true, notices: notices });
  } catch (error: any) {
    console.log("CATCH Controller bắt lỗi:" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
