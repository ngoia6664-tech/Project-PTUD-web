import type { Request, Response } from "express";
import {
  getCurriculumCoursesSummary,
} from "../queries/adminStudyQueries";
import { toCohort } from "../utils/cohorts";
import { GRADE_SCALE } from "../utils/transcriptParser";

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
