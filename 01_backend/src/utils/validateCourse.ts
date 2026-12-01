// kiểm tra 1 môn do client gửi; trả chuỗi lỗi, hoặc null nếu hợp lệ
function isIntInRange(x: unknown, min: number, max: number): boolean {
  return typeof x === "number" && Number.isInteger(x) && x >= min && x <= max;
}
// số bất kỳ (không NaN/Infinity) trong khoảng [min, max]?
function isNumInRange(x: unknown, min: number, max: number): boolean {
  return typeof x === "number" && Number.isFinite(x) && x >= min && x <= max;
}
export function validateCourse(c: any): string | null {
  if (typeof c !== "object" || c === null || Array.isArray(c))
    return "mỗi môn phải là một object";
  if (typeof c.mon !== "string" || c.mon.trim() === "" || c.mon.length > 200)
    return "tên môn phải là chuỗi không rỗng, tối đa 200 ký tự";
  if (typeof c.namHoc !== "string" || !/^\d{4}-\d{4}$/.test(c.namHoc))
    return "năm học phải có dạng 2024-2025";
  const [a, b] = c.namHoc.split("-").map(Number);
  if (b !== a + 1) return "năm học phải là hai năm liên tiếp";
  if (a > new Date().getFullYear())
    return "năm học không được lớn hơn năm hiện tại";

  if (!isIntInRange(c.tinChi, 1, 10)) return "tín chỉ phải là số nguyên 1–10";
  if (!isIntInRange(c.hocKy, 1, 3)) return "học kỳ phải là số nguyên 1–3";
  if (!isIntInRange(c.lan, 1, 10)) return "số lần phải là số nguyên 1–10";
  if (!isNumInRange(c.tp1, 0, 10)) return "TP1 phải từ 0 đến 10";
  if (!isNumInRange(c.tp2, 0, 10)) return "TP2 phải từ 0 đến 10";
  if (!isNumInRange(c.diemThi, 0, 10)) return "Điểm thi phải từ 0 đến 10";

  return null;
}
