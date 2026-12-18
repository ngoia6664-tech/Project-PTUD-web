import type { Request, Response } from "express";
import {
  getScheduleClasses,
  getScheduleByClass,
  getCurriculumCoursesSummary,
} from "../queries/adminStudyQueries";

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

export async function getCurriculumCoursesController(_req: Request, res: Response) {
  try {
    const courses = await getCurriculumCoursesSummary();
    res.status(200).json({ message: "Lấy danh sách môn thành công", ok: true, courses: courses });
  } catch (error: any) {
    console.log("CATCH Controller bắt lỗi:" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
