import type { Request, Response } from "express";
import {
  TranscriptRowWithCredits,
  calculateGpa,
  processTranscript,
  findBadRows,
  calculateCourseScore,
} from "../utils/transcriptParser";
import { validateCourse } from "../utils/validateCourse";
import { getGradeSnapshots, saveGradeSnapshot } from "../queries/gradesQueries";
// xử lí bảng điểm của các môn cho hợp lệ trước
export function parseTranscriptController(req: Request, res: Response) {
  const { text } = req.body ?? {};
  if (typeof text !== "string" || text.trim() === "" || text.length > 50000) {
    res
      .status(400)
      .json({ message: "Chuỗi truyền vào không hợp lệ", ok: false });
    return;
  }
  const courses = processTranscript(text); // courses là khóa học hoặc dịch ra là môn học;
  const warnings = findBadRows(text); // các dòng có điểm sai nên bị bỏ (để báo người dùng)

  if (courses.length === 0) {
    res.status(400).json({
      message: "Không đọc được môn nào từ chuỗi",
      ok: false,
      warnings: warnings,
    }); // em không biết nên để ok true hay false;
    return;
  }
  res.status(200).json({
    message: "đọc bảng thành công",
    ok: true,
    courses: courses,
    warnings: warnings,
  });
}
// Sau đó dựa vào bảng điểm đã xử lí mới yêu cầu bắt đầu tính GPA
export function calculateGpaController(req: Request, res: Response) {
  const { courses } = req.body ?? {};
  if (!Array.isArray(courses)) {
    res
      .status(400)
      .json({ message: "Mảng truyền vào không hợp lệ", ok: false });
    return;
  }
  if (courses.length === 0) {
    res
      .status(400)
      .json({ message: "Không có môn học nào trong danh sách", ok: false });
    return;
  }
  if (courses.length > 100) {
    res
      .status(400)
      .json({ message: "Mảng truyền vào không quá 100 phần tử", ok: false });
    return;
  }
  for (const x of courses) {
    const tinChi = x.tinChi;
    if (!Number.isInteger(tinChi) || tinChi < 1 || tinChi > 10) {
      res.status(400).json({
        message: "tín chỉ không hợp lệ",
        ok: false,
      });
      return;
    }
  }
  try {
    const GPA = calculateGpa(courses as TranscriptRowWithCredits[]);
    res
      .status(200)
      .json({ message: "Tính GPA thành công", GPA: GPA, ok: true });
  } catch (error: any) {
    console.log("[CATCH] báo lỗi :" + error.message);
    res.status(400).json({ message: "Tính GPA không thành công", ok: false });
  }
}
export async function saveGradeSnapshotController(req: Request, res: Response) {
  const data = req.body ?? {};
  const { courses } = data ?? {};
  const user_id = res.locals.user.id;
  // courses không phải mảng
  if (!Array.isArray(courses)) {
    res
      .status(400)
      .json({ message: "Dữ liệu truyền vào không phải mảng", ok: false });
    return;
  }
  //courses .length = 0 và 100
  if (courses.length === 0 || courses.length > 100) {
    res.status(400).json({
      message: "Mảng truyền vào có kích thước không hợp lệ",
      ok: false,
    });
    return;
  }
  for (let i = 0; i < courses.length; i++) {
    const err = validateCourse(courses[i]);
    if (err !== null) {
      res.status(400).json({ message: `Môn thứ ${i + 1}: ${err}`, ok: false });
      return;
    }
  }
  // trả 1 mảng mới tính dqt diemThi , diemChu từ client không lấy trực tiếp
  const cleanCourses = courses.map((c) => {
    const diem = calculateCourseScore(c.tp1, c.tp2, c.diemThi)!; // đã kiểm tra ở trên nên không null
    return {
      namHoc: c.namHoc,
      hocKy: c.hocKy,
      mon: c.mon.trim(),
      lan: c.lan,
      tp1: c.tp1,
      tp2: c.tp2,
      dqt: diem.dqt,
      diemThi: c.diemThi,
      diemHP: diem.diemHP,
      diemChu: diem.diemChu,
      tinChi: c.tinChi,
    };
  });
  try {
    await saveGradeSnapshot(
      user_id as number,
      cleanCourses as TranscriptRowWithCredits[],
    ); // Lưu bẳng mảng mới do backend tính
    res
      .status(200)
      .json({ message: "Lưu môn lên server thành công", ok: true });
  } catch (error: any) {
    console.log("CATCH Controller bắt lỗi:" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
export async function getGradeSnapshotController(req: Request, res: Response) {
  const user_id = res.locals.user.id;
  try {
    const kq = await getGradeSnapshots(user_id);
    res.status(200).json({
      message: "Lấy kết quả thành công",
      ok: true,
      courses: kq ?? [], // chưa lưu gì thì trả mảng rỗng, không phải lỗi
    });
  } catch (error: any) {
    console.log("CATCH Controller bắt lỗi:" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
export async function getGradeSummaryController(req: Request, res: Response) {
  const user_id = res.locals.user.id;
  try {
    const snapshot = await getGradeSnapshots(user_id);
    if (snapshot === null || snapshot.length === 0) {
      res
        .status(200)
        .json({ message: "Bảng chưa có dữ liệu", ok: true, summary: null });
      return;
    }
    const courses = snapshot as TranscriptRowWithCredits[];
    const GPA = calculateGpa(courses);
    const totalCredits = courses.reduce((acc, cur) => acc + cur.tinChi, 0);
    const coursesCount = courses.length; // chưa biết là lấy cái gì vì không hiểu tiếng anh
    res.status(200).json({
      message: "Lấy kết quả thành công",
      ok: true,
      summary: {
        GPA: GPA,
        totalCredits: totalCredits,
        coursesCount: coursesCount,
      },
    });
  } catch (error: any) {
    res.status(500).json({
      message: "Lỗi server",
      ok: false,
      summary: null,
    });
  }
}
