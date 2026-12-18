// Danh sách ngành và khóa hợp lệ. KHỚP backend 01_backend/src/utils/cohorts.ts: đổi ở đâu phải đổi cả hai nơi.
export const MAJORS = [
  { code: "AT", label: "An toàn thông tin", min: 12, max: 23 },
  { code: "CT", label: "Công nghệ thông tin", min: 1, max: 11 },
  { code: "DT", label: "Điện tử viễn thông", min: 1, max: 10 },
] as const;

export type MajorCode = (typeof MAJORS)[number]["code"];

/** Các khóa của một ngành, ví dụ CT -> ["CT1", ..., "CT11"]. Ngành lạ trả mảng rỗng. */
export function getCohortsOf(major: string): string[] {
  const info = MAJORS.find((item) => item.code === major);
  if (!info) return [];
  const result: string[] = [];
  for (let n = info.min; n <= info.max; n++) result.push(`${info.code}${n}`);
  return result;
}

export function isValidCohort(cohort: string): boolean {
  return MAJORS.some((item) => getCohortsOf(item.code).includes(cohort));
}

/** Ngành của một khóa: "CT9" -> "CT". Không hợp lệ thì "". */
export function majorOf(cohort: string): string {
  return isValidCohort(cohort) ? cohort.slice(0, 2) : "";
}

/** Gợi ý khóa từ mã sinh viên: CT090312 -> CT9, AT210045 -> AT21. Ngoài danh sách thì "". */
export function suggestCohort(studentCode: string): string {
  const match = /^([A-Za-z]{2})(\d{2})/.exec(studentCode.trim());
  if (!match) return "";
  const cohort = match[1].toUpperCase() + Number(match[2]);
  return isValidCohort(cohort) ? cohort : "";
}
