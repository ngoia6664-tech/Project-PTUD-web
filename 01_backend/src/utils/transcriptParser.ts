export type TranscriptRow = {
  // Dong
  namHoc: string;
  hocKy: number;
  mon: string;
  lan: number;
  tp1: number | null;
  tp2: number | null;
  dqt: number | null;
  diemThi: number | null;
  diemHP: number | null;
  diemChu: string | null;
};
//kiểm tra và trả về số hoặc null
function parseScoreOrNull(s: string): number | null {
  if (s.trim() === "") return null;
  const n = Number(s);
  // không phải số, hoặc ngoài khoảng 0–10 thì coi như không hợp lệ
  return Number.isNaN(n) || n < 0 || n > 10 ? null : n;
}
// làm tròn 1 chữ số (6.05 → 6.1, 6.049 → 6.0); cộng 1e-9 để tránh sai số số thực
function round1(x: number): number {
  return Math.round(x * 10 + 1e-9) / 10;
}
// Thang điểm KMA: điểm học phần tối thiểu -> điểm chữ -> điểm hệ 4.
// Dùng chung cho tính GPA và trang Thang điểm của admin (GET /api/admin/grade-scale).
export const GRADE_SCALE = [
  { letter: "A+", minScore: 9.0, points: 4 },
  { letter: "A", minScore: 8.5, points: 3.8 },
  { letter: "B+", minScore: 7.8, points: 3.5 },
  { letter: "B", minScore: 7.0, points: 3 },
  { letter: "C+", minScore: 6.3, points: 2.4 },
  { letter: "C", minScore: 5.5, points: 2 },
  { letter: "D+", minScore: 4.8, points: 1.5 },
  { letter: "D", minScore: 4.0, points: 1 },
  { letter: "F", minScore: 0, points: 0 },
] as const;

// từ điểm học phần suy ra điểm chữ: mức đầu tiên (từ cao xuống) mà điểm đạt tới
function convertScoreToLetter(diemHP: number): string {
  return GRADE_SCALE.find((g) => diemHP >= g.minScore)?.letter ?? "F";
}
export function calculateCourseScore( //Tính các điểm quá trình , học phần , => điểm chữ
  tp1: number | null,
  tp2: number | null,
  diemThi: number | null,
): { dqt: number; diemHP: number; diemChu: string } | null {
  if (tp1 === null || tp2 === null || diemThi === null) {
    return null;
  }
  const dqt = round1(tp1 * 0.7 + tp2 * 0.3);
  const diemHP = round1(dqt * 0.3 + diemThi * 0.7);
  const diemChu = convertScoreToLetter(diemHP);
  return { dqt: dqt, diemHP: diemHP, diemChu: diemChu };
}
export function parseTranscriptText(text: string): TranscriptRow[] {
  //chữ dán vào thành các dòng
  //
  const ketQua: TranscriptRow[] = [];
  const cacDong = text.split("\n");

  for (const dong of cacDong) {
    const cot = dong.split("\t");

    // Bỏ dòng rác: quá ít ô, hoặc ô đầu không phải số thứ tự
    if (cot.length < 9) continue;
    if (cot[0].trim() === "" || !Number.isInteger(Number(cot[0]))) continue;

    const [, , namHoc, hocKy, mon, lan, tp1, tp2, , diemThi = ""] = cot;
    const t1 = parseScoreOrNull(tp1);
    const t2 = parseScoreOrNull(tp2);
    const dt = parseScoreOrNull(diemThi);
    const diem = calculateCourseScore(t1, t2, dt);
    ketQua.push({
      namHoc: namHoc.trim(),
      hocKy: Number(hocKy),
      mon: mon.trim(),
      lan: Number(lan),
      tp1: t1,
      tp2: t2,
      dqt: diem?.dqt ?? null,
      diemThi: dt,
      diemHP: diem?.diemHP ?? null,
      diemChu: diem?.diemChu ?? null,
    });
  }
  return ketQua;
}
export function filterGpaCourses(rows: TranscriptRow[]): TranscriptRow[] {
  // Lọc các môn tính được GPA
  // giữ lại dòng thỏa CẢ BA điều kiện
  const MonTinhGPA = rows.filter(
    (x) =>
      x.diemThi !== null &&
      !x.mon.startsWith("Giáo dục thể chất") &&
      x.diemChu !== null, // dòng thiếu TP thì không tính được điểm chữ → bỏ
  );
  return MonTinhGPA;
  //   1. diemThi khác null
  //   2. mon KHÔNG bắt đầu bằng "Giáo dục thể chất"
  //   3. diemChu khác null (đã tính được điểm)
}
export function keepLatestAttempts(rows: TranscriptRow[]) {
  // Giữ lại các môn mới nhất không tính học lại
  const latestByCourse = new Map<string, TranscriptRow>();
  for (const d of rows) {
    const existing = latestByCourse.get(d.mon);
    if (!existing || d.lan > existing.lan) {
      latestByCourse.set(d.mon, d);
    }
  }
  return [...latestByCourse.values()];
}
export type TranscriptRowWithCredits = TranscriptRow & { tinChi: number }; // Dòng kèm tín chỉ
// Từ thang điểm 4 => GPA
const LETTER_TO_GPA_POINTS: Record<string, number> = Object.fromEntries(
  GRADE_SCALE.map((g) => [g.letter, g.points]),
);

// Giữ lại môn không phải điểm F
export function excludeFailedCourses(rows: TranscriptRow[]): TranscriptRow[] {
  return rows.filter((d) => d.diemChu !== "F");
}
export type ParseWarning = { line: number; mon: string; reason: string };

// Ô trống = chưa có điểm (không phải lỗi); ô có chữ mà sai = lỗi
function checkCell(raw: string, label: string): string | null {
  if (raw.trim() === "") return null;
  // Mã đặc biệt của trường (vd N100) không phải điểm nhập sai → không báo
  if (/^[A-Za-z]\d+$/.test(raw.trim())) return null;
  return parseScoreOrNull(raw) === null
    ? `${label} = "${raw}" không hợp lệ (cần 0–10)`
    : null;
}

export function findBadRows(text: string): ParseWarning[] {
  const warnings: ParseWarning[] = [];
  const cacDong = text.split("\n");

  for (let i = 0; i < cacDong.length; i++) {
    const cot = cacDong[i].split("\t");

    // Cùng điều kiện lọc dòng rác như tachDong: dòng rác/tiêu đề/trống thì bỏ qua, không báo
    if (cot.length < 9) continue;
    if (cot[0].trim() === "" || !Number.isInteger(Number(cot[0]))) continue;

    // Cùng vị trí cột như tachDong
    const [, , , , mon, , tp1, tp2, , diemThi = ""] = cot;

    // Kiểm tra 3 ô điểm, giữ lại những ô có lỗi
    const errors = [
      checkCell(tp1, "TP1"),
      checkCell(tp2, "TP2"),
      checkCell(diemThi, "Điểm thi"),
    ].filter((e): e is string => e !== null);

    if (errors.length > 0) {
      warnings.push({
        line: i + 1,
        mon: mon.trim(),
        reason: errors.join("; "),
      });
    }
  }
  return warnings;
}

// GPA = tổng(điểm thang 4 × tín) / tổng tín
export function calculateGpa(rows: TranscriptRowWithCredits[]): number {
  let tongDiem = 0;
  let tongTin = 0;
  for (const d of rows) {
    if (d.diemChu !== null) {
      const diem4 = LETTER_TO_GPA_POINTS[d.diemChu];
      if (diem4 === undefined) {
        throw new Error(`Điểm chữ không hợp lệ: ${d.diemChu}`);
      }
      tongTin += d.tinChi;
      tongDiem += diem4 * d.tinChi;
    }
  }
  if (tongTin === 0) return 0;
  return Math.round((tongDiem / tongTin) * 100) / 100;
}

// Cả chuỗi: chữ dán vào → danh sách môn sẽ tính GPA // xử lí sau khi đã lọc từ dán text > lọc môn Tính GPA > lấy lần mới nhất > bỏ môn có F
export function processTranscript(text: string): TranscriptRow[] {
  return excludeFailedCourses(
    keepLatestAttempts(filterGpaCourses(parseTranscriptText(text))),
  );
}
