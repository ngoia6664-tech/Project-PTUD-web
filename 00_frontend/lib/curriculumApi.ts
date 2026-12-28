import { apiFetch } from "@/lib/api";
import type { QldtImportResult } from "@/lib/classScheduleApi";
import { TOTAL_PROGRAM_CREDITS } from "@/lib/mock/dashboard";

export interface ApiCurriculumCourse {
  id: number;
  block_name: string;
  course_code: string;
  course_name: string;
  credits: number;
  is_elective: boolean;
  semester: number | null;
  completed: boolean;
  cohort: string;
}

export interface CurriculumCourse {
  id: string;
  blockName: string;
  code: string;
  name: string;
  credits: number;
  isElective: boolean;
  semester: number | null;
  completed: boolean;
  cohort: string;
}

export interface CurriculumSummary {
  requiredCredits: number;
  completedCredits: number;
  completedCourses: number;
  totalCourses: number;
}

/**
 * Tín chỉ đã học / tổng toàn khóa, dùng chung cho Tổng quan, Học tập, GPA để khớp trang Chương trình:
 * có chương trình đào tạo đã nhập thì lấy số của nó, chưa nhập thì lấy tín chỉ trong bảng điểm / 150.
 */
export function programCredits(program: CurriculumSummary | null | undefined, gradedCredits: number | null) {
  if (program && program.requiredCredits > 0) {
    return { done: program.completedCredits, total: program.requiredCredits };
  }
  return { done: gradedCredits, total: TOTAL_PROGRAM_CREDITS };
}

export interface CurriculumData {
  courses: CurriculumCourse[];
  summary: CurriculumSummary | null;
}

// Chuẩn hóa tên môn để so khớp: khớp backend curriculumParser.ts (bỏ "(môn thay thế)", gộp khoảng trắng, chữ thường).
export function normalizeCourseName(name: string): string {
  return name.replace(/\(môn thay thế\)/i, "").replace(/\s+/g, " ").trim().toLowerCase();
}

export function mapApiCurriculumCourse(item: ApiCurriculumCourse): CurriculumCourse {
  return {
    id: String(item.id),
    blockName: item.block_name,
    code: item.course_code,
    name: item.course_name,
    credits: item.credits,
    isElective: item.is_elective,
    semester: item.semester,
    completed: item.completed,
    cohort: item.cohort,
  };
}

export async function fetchCurriculum(): Promise<CurriculumData> {
  const response = await apiFetch<{
    ok: boolean;
    message?: string;
    courses: ApiCurriculumCourse[];
    summary: CurriculumSummary | null;
  }>("/curriculum");
  if (!response?.ok || !Array.isArray(response.courses)) {
    throw new Error(response?.message || "Không thể tải chương trình đào tạo. Vui lòng thử lại.");
  }
  return {
    courses: response.courses.map(mapApiCurriculumCourse),
    summary: response.summary,
  };
}

export async function importCurriculum(content: string, cohort: string): Promise<QldtImportResult> {
  const response = await apiFetch<QldtImportResult>("/curriculum/import", {
    method: "POST",
    body: { content, cohort: cohort.trim().toUpperCase() },
  });
  if (!response?.ok) {
    throw new Error(response?.message || "Không thể nhập chương trình đào tạo. Vui lòng thử lại.");
  }
  return response;
}
