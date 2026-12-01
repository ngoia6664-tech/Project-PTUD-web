export type Dong = {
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

function soHoacNull(s: string): number | null {
  if (s.trim() === "") return null;
  const n = Number(s);
  // không phải số, hoặc ngoài khoảng 0–10 thì coi như không hợp lệ
  return Number.isNaN(n) || n < 0 || n > 10 ? null : n;
}
// làm tròn 1 chữ số (6.05 → 6.1, 6.049 → 6.0); cộng 1e-9 để tránh sai số số thực
function round1(x: number): number {
  return Math.round(x * 10 + 1e-9) / 10;
}
function convert_10To4(diemHP: number): string {
  switch (true) {
    case diemHP >= 9.0:
      return "A+";
    case diemHP >= 8.5:
      return "A";
    case diemHP >= 7.8:
      return "B+";
    case diemHP >= 7.0:
      return "B";
    case diemHP >= 6.3:
      return "C+";
    case diemHP >= 5.5:
      return "C";
    case diemHP >= 4.8:
      return "D+";
    case diemHP >= 4.0:
      return "D";
    default:
      return "F";
  }
}
export function tinhDiem(
  tp1: number | null,
  tp2: number | null,
  diemThi: number | null,
): { dqt: number; diemHP: number; diemChu: string } | null {
  if (tp1 === null || tp2 === null || diemThi === null) {
    return null;
  }
  const dqt = round1(tp1 * 0.7 + tp2 * 0.3);
  const diemHP = round1(dqt * 0.3 + diemThi * 0.7);
  const diemChu = convert_10To4(diemHP);
  return { dqt: dqt, diemHP: diemHP, diemChu: diemChu };
}
export function tachDong(text: string): Dong[] {
  const ketQua: Dong[] = [];
  const cacDong = text.split("\n");

  for (const dong of cacDong) {
    const cot = dong.split("\t");

    // Bỏ dòng rác: quá ít ô, hoặc ô đầu không phải số thứ tự
    if (cot.length < 9) continue;
    if (cot[0].trim() === "" || !Number.isInteger(Number(cot[0]))) continue;

    const [, , namHoc, hocKy, mon, lan, tp1, tp2, , diemThi = ""] = cot;
    const t1 = soHoacNull(tp1);
    const t2 = soHoacNull(tp2);
    const dt = soHoacNull(diemThi);
    const diem = tinhDiem(t1, t2, dt);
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
export function locMonTinhGPA(dongs: Dong[]): Dong[] {
  // giữ lại dòng thỏa CẢ BA điều kiện
  const MonTinhGPA = dongs.filter(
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
export function gopHocLai(dongs: Dong[]) {
  const latestByCourse = new Map<string, Dong>();
  for (const d of dongs) {
    const exitsting = latestByCourse.get(d.mon);
    if (!exitsting || d.lan > exitsting.lan) {
      latestByCourse.set(d.mon, d);
    }
  }
  return [...latestByCourse.values()];
}
export type DongCoTin = Dong & { tinChi: number };

const DIEM_SO_4: Record<string, number> = {
  "A+": 4,
  A: 3.8,
  "B+": 3.5,
  B: 3,
  "C+": 2.4,
  C: 2,
  "D+": 1.5,
  D: 1,
  F: 0,
};

// Giữ lại môn không phải điểm F
export function boMonF(dongs: Dong[]): Dong[] {
  return dongs.filter((d) => d.diemChu !== "F");
}
export type ParseWarning = { line: number; mon: string; reason: string };

// Ô trống = chưa có điểm (không phải lỗi); ô có chữ mà sai = lỗi
function checkCell(raw: string, label: string): string | null {
  if (raw.trim() === "") return null;
  // Mã đặc biệt của trường (vd N100) không phải điểm nhập sai → không báo
  if (/^[A-Za-z]\d+$/.test(raw.trim())) return null;
  return soHoacNull(raw) === null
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
export function tinhGPA(dongs: DongCoTin[]): number {
  let tongDiem = 0;
  let tongTin = 0;
  for (const d of dongs) {
    if (d.diemChu !== null) {
      const diem4 = DIEM_SO_4[d.diemChu];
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

// Cả chuỗi: chữ dán vào → danh sách môn sẽ tính GPA
export function xuLyBangDiem(text: string): Dong[] {
  return boMonF(gopHocLai(locMonTinhGPA(tachDong(text))));
}
