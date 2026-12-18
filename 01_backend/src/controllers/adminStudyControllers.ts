import type { Request, Response } from "express";
import {
  getScheduleClasses,
  getScheduleByClass,
  getCurriculumCoursesSummary,
} from "../queries/adminStudyQueries";
import { toCohort } from "../utils/cohorts";
import { GRADE_SCALE } from "../utils/transcriptParser";

export async function getScheduleClassesController(_req: Request, res: Response) {
  try {
    const classes = await getScheduleClasses();
    res.status(200).json({ message: "Lấy danh sách lớp thành công", ok: true, classes: classes });
  } catch (error: any) {
    console.log("CATCH Controller bắt lỗi:" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}

export async function getScheduleByClassController(req: Request, res: Response) {
  const className = req.query.class_name;
  if (typeof className !== "string" || className.length < 1 || className.length > 50) {
    res.status(400).json({ message: "class_name phải là chuỗi 1–50 ký tự", ok: false });
    return;
  }
  try {
    const sessions = await getScheduleByClass(className);
    res.status(200).json({ message: "Lấy lịch của lớp thành công", ok: true, sessions: sessions });
  } catch (error: any) {
    console.log("CATCH Controller bắt lỗi:" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}

export async function getCurriculumCoursesController(req: Request, res: Response) {
  // Admin phải chọn khóa trước (vd CT9) mới xem được chương trình của khóa đó
  const cohort = toCohort(req.query.cohort);
  if (cohort === null) {
    res.status(400).json({ message: "Chọn khóa hợp lệ (AT12–AT23, CT1–CT11, DT1–DT10)", ok: false });
    return;
  }
  try {
    const courses = await getCurriculumCoursesSummary(cohort);
    res.status(200).json({ message: "Lấy danh sách môn thành công", ok: true, courses: courses });
  } catch (error: any) {
    console.log("CATCH Controller bắt lỗi:" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}

// Thang điểm đang dùng để tính GPA (chỉ đọc, lấy thẳng từ code tính điểm nên luôn khớp)
export function getGradeScaleController(_req: Request, res: Response) {
  res.status(200).json({ message: "Lấy thang điểm thành công", ok: true, scale: GRADE_SCALE });
}
