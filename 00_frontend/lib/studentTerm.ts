// Học kỳ theo cách đặt mã của qldt: "HK_năm_năm", vd "2_2026_2027" = học kỳ 2 năm học 2026–2027.
// hk 3 là học kỳ hè.
export interface AcademicTerm {
  hk: 1 | 2 | 3;
  startYear: number; // năm đầu của năm học (2026 trong 2026–2027)
}

// Ngày (YYYY-MM-DD) thuộc học kỳ nào: HK1 tháng 8–12, HK2 tháng 1–6, hè tháng 7.
// shortcut: đoán theo tháng vì trang lịch dán vào không ghi mã học kỳ; nếu trường đổi lịch năm học thì sửa ở đây.
export function academicTermOf(ymd: string): AcademicTerm {
  const year = Number(ymd.slice(0, 4));
  const month = Number(ymd.slice(5, 7));
  if (month >= 8) return { hk: 1, startYear: year };
  if (month === 7) return { hk: 3, startYear: year - 1 };
  return { hk: 2, startYear: year - 1 };
}

export function termCode(term: AcademicTerm): string {
  return `${term.hk}_${term.startYear}_${term.startYear + 1}`;
}

// Kỳ thứ mấy của sinh viên (Kỳ 1 = HK1 năm nhập học). Học kỳ hè không có số kỳ → null.
export function studentTermNumber(admissionYear: number, term: AcademicTerm): number | null {
  if (term.hk === 3) return null;
  const n = (term.startYear - admissionYear) * 2 + term.hk;
  return n >= 1 ? n : null;
}

// Nhãn dễ đọc: "Kỳ 6 · HK2 2026–2027" hoặc "Học kỳ hè 2026–2027"
export function termLabel(term: AcademicTerm, admissionYear?: number | null): string {
  const years = `${term.startYear}–${term.startYear + 1}`;
  if (term.hk === 3) return `Học kỳ hè ${years}`;
  const n = admissionYear ? studentTermNumber(admissionYear, term) : null;
  return n ? `Kỳ ${n} · HK${term.hk} ${years}` : `HK${term.hk} ${years}`;
}
