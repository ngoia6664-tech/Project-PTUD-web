import { useMemo } from "react";
import { MOCK_CURRICULUM_RESPONSE, type Course } from "@/lib/mock/dashboard";

export type JourneyStatus = "done" | "current" | "future";

export interface JourneySemester {
  id: number;
  label: string;
  status: JourneyStatus;
  credits: number;
  earnedCredits: number;
  courseCount: number;
  progressPct: number;
}

export const TOTAL_SEMESTERS = 10;

export function buildSemesters(courses: Course[]): JourneySemester[] {
  return Array.from({ length: TOTAL_SEMESTERS }, (_, i) => {
    const id = i + 1;
    const list = courses.filter((c) => c.semester === id);
    const credits = list.reduce((s, c) => s + c.credits, 0);
    const earnedCredits = list
      .filter((c) => c.status === "da-hoc")
      .reduce((s, c) => s + c.credits, 0);
    const status: JourneyStatus = list.some((c) => c.status === "dang-hoc")
      ? "current"
      : earnedCredits === credits && credits > 0
        ? "done"
        : "future";
    return {
      id,
      label: `Học kỳ ${id}`,
      status,
      credits,
      earnedCredits,
      courseCount: list.length,
      progressPct: credits ? Math.round((earnedCredits / credits) * 100) : 0,
    };
  });
}

/**
 * Học kỳ cho Hành trình sinh viên.
 * Hiện chưa có endpoint chương trình đào tạo thật (cùng nguồn với trang
 * /dashboard/curriculum: MOCK_CURRICULUM_RESPONSE) nên luôn là dữ liệu mẫu.
 * Khi có API thật: thay `courses` bằng dữ liệu fetch và đặt isDemoData=false.
 */
export function useJourneySemesters() {
  const semesters = useMemo(
    () => buildSemesters(MOCK_CURRICULUM_RESPONSE.data),
    [],
  );
  return { semesters, isDemoData: true };
}
