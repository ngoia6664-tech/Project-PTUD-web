import type { Request, Response } from "express";
import {
  parseCurriculum,
  normalizeCourseName,
  buildCurriculumSummary,
} from "../services/curriculumParser";
import { replaceCurriculumCourses, getCurriculumCourses } from "../queries/curriculumQueries";
import { getGradeSnapshots } from "../queries/gradesQueries";
import { toCohort } from "../utils/cohorts";

export async function importCurriculumController(req: Request, res: Response) {
  const userId = res.locals.user.id;
  const { content, cohort } = req.body ?? {};
  if (typeof content !== "string" || content.trim() === "") {
    res.status(400).json({ message: "Nội dung không hợp lệ", ok: false });
    return;
  }
  // Khóa phải nằm trong danh sách AT12–AT23, CT1–CT11, DT1–DT10 (sinh viên xác nhận gợi ý từ mã sinh viên)
  const cohortCode = toCohort(cohort);
  if (cohortCode === null) {
    res.status(400).json({ message: "Khóa không hợp lệ (AT12–AT23, CT1–CT11, DT1–DT10)", ok: false });
    return;
  }
  if (content.length > 500_000) {
    res.status(400).json({ message: "Nội dung quá lớn (tối đa 500 KB)", ok: false });
    return;
  }
  const { courses, skipped } = parseCurriculum(content);
  if (courses.length === 0) {
    res.status(400).json({
      message: "Không đọc được môn nào. Hãy mở trang Chương trình đào tạo rồi Ctrl+A, Ctrl+C",
      ok: false,
    });
    return;
  }
  // Chương trình thật khoảng 80 môn; chặn số lớn để câu INSERT không vượt giới hạn tham số
  if (courses.length > 2000) {
    res.status(400).json({ message: "Quá nhiều môn trong nội dung dán (tối đa 2000)", ok: false });
    return;
  }
  try {
    await replaceCurriculumCourses(userId, cohortCode, courses);
    res.status(200).json({
      message: "Nhập chương trình đào tạo thành công",
      ok: true,
      inserted: courses.length,
      skipped: skipped,
      cohort: cohortCode,
    });
  } catch (error: any) {
    console.log("CATCH Controller bắt lỗi:" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}

export async function getCurriculumController(_req: Request, res: Response) {
  const userId = res.locals.user.id;
  try {
    const rows = await getCurriculumCourses(userId);
    if (rows.length === 0) {
      // chưa nhập gì: không phải lỗi
      res.status(200).json({ message: "Chưa nhập chương trình đào tạo", ok: true, courses: [], summary: null });
      return;
    }
    // Tên các môn đã qua (điểm chữ khác F) trong bảng điểm
    const snapshot = (await getGradeSnapshots(userId)) ?? [];
    const passedNames = new Set<string>();
    for (const g of snapshot) {
      if (g.diemChu !== "F") passedNames.add(normalizeCourseName(String(g.mon)));
    }
    const courses = rows.map((r) => ({
      ...r,
      completed: passedNames.has(normalizeCourseName(r.course_name)),
    }));
    const summary = buildCurriculumSummary(
      courses.map((c) => ({
        blockName: c.block_name,
        credits: c.credits,
        isElective: c.is_elective,
        completed: c.completed,
      })),
    );
    res.status(200).json({ message: "Lấy chương trình đào tạo thành công", ok: true, courses: courses, summary: summary });
  } catch (error: any) {
    console.log("CATCH Controller bắt lỗi:" + error.message);
    res.status(500).json({ message: "Lỗi server", ok: false });
  }
}
