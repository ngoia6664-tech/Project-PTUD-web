import { apiFetch } from "@/lib/api";
import type { QldtImportResult } from "@/lib/classScheduleApi";

export interface ApiCurriculumCourse {
  id: number;
  block_name: string;
  course_code: string;
  course_name: string;
  credits: number;
  is_elective: boolean;
  semester: number | null;
  completed: boolean;
  cohort: string | null;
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
  cohort: string | null;
}

export interface CurriculumSummary {
  requiredCredits: number;
  completedCredits: number;
  completedCourses: number;
  totalCourses: number;
}

export interface CurriculumData {
  courses: CurriculumCourse[];
  summary: CurriculumSummary | null;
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
    cohort: item.cohort ?? null,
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

// Khóa gồm 2 chữ cái ngành + 1-2 chữ số, ví dụ CT9, AT21 (cùng luật với backend).
export const COHORT_PATTERN = /^[A-Z]{2}[0-9]{1,2}$/;

/** Gợi ý khóa từ mã sinh viên: CT090312 -> CT9, AT210045 -> AT21. Không khớp thì trả "". */
export function suggestCohort(studentCode: string): string {
  const match = /^([A-Za-z]{2})(\d{2})/.exec(studentCode.trim());
  if (!match) return "";
  return match[1].toUpperCase() + Number(match[2]);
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
