import { useCallback, useEffect, useState } from "react";
import { fetchCurriculum, type CurriculumCourse } from "@/lib/curriculumApi";
import { fetchProfile } from "@/lib/profileApi";
import { academicTermOf, studentTermNumber } from "@/lib/studentTerm";
import { toYmd } from "@/lib/studyData";

export type JourneyStatus = "done" | "current" | "future";

export interface JourneySemester {
  id: number; // kỳ dự kiến trong chương trình; 0 = môn chưa xếp kỳ
  label: string;
  status: JourneyStatus;
  credits: number;
  earnedCredits: number;
  courseCount: number;
  doneCount: number; // số môn đã hoàn thành
  progressPct: number;
  courses: CurriculumCourse[];
}

/**
 * Nhóm môn theo `semester` (kỳ dự kiến). Môn không có kỳ gom vào "Chưa xếp kỳ" (id 0, cuối danh sách).
 * Khi thiếu năm nhập học, dùng kỳ đầu tiên chưa hoàn thành làm kỳ hiện tại.
 */
export function buildSemesters(courses: CurriculumCourse[], currentTerm?: number | null): JourneySemester[] {
  const bySemester = new Map<number, CurriculumCourse[]>();
  for (const course of courses) {
    const id = course.semester ?? 0;
    bySemester.set(id, [...(bySemester.get(id) ?? []), course]);
  }
  // Kỳ 1, 2, 3... trước, "Chưa xếp kỳ" (0) xuống cuối.
  const ids = [...bySemester.keys()].sort((a, b) => (a || Infinity) - (b || Infinity));

  let currentFound = false;
  return ids.map((id) => {
    const list = bySemester.get(id)!;
    const credits = list.reduce((sum, c) => sum + c.credits, 0);
    const earnedCredits = list.filter((c) => c.completed).reduce((sum, c) => sum + c.credits, 0);
    const doneCount = list.filter((c) => c.completed).length;
    let status: JourneyStatus = "future";
    if (id !== 0) {
      if (currentTerm != null) {
        if (id < currentTerm) status = "done";
        else if (id === currentTerm) status = "current";
      } else if (doneCount === list.length) status = "done";
      else if (!currentFound) {
        status = "current";
        currentFound = true;
      }
    }
    return {
      id,
      label: id === 0 ? "Chưa xếp kỳ" : `Học kỳ ${id}`,
      status,
      credits,
      earnedCredits,
      courseCount: list.length,
      doneCount,
      progressPct: credits ? Math.round((earnedCredits / credits) * 100) : 0,
      courses: list,
    };
  });
}

/** Học kỳ cho Hành trình sinh viên, lấy từ chương trình đào tạo đã nhập (GET /curriculum). */
export function useJourneySemesters() {
  const [semesters, setSemesters] = useState<JourneySemester[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchCurriculum(), fetchProfile().catch(() => null)])
      .then(([data, profile]) => {
        if (cancelled) return;
        const term = academicTermOf(toYmd(new Date()));
        // Trong kỳ hè, giữ mốc ở HK2 của cùng năm học.
        const currentTerm = profile?.admission_year
          ? studentTermNumber(profile.admission_year, term.hk === 3 ? { ...term, hk: 2 } : term)
          : null;
        setSemesters(buildSemesters(data.courses, currentTerm));
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error && err.message ? err.message : "Không thể tải chương trình đào tạo.");
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const reload = useCallback(() => {
    setSemesters(null);
    setError(null);
    setReloadTick((n) => n + 1);
  }, []);

  return { semesters, loading: semesters === null && error === null, error, reload };
}
