// Các khóa đang đào tạo, giống danh sách trên cổng qldt:
// AT12–AT23 (An toàn thông tin), CT1–CT11 (Công nghệ thông tin), DT1–DT10 (Điện tử viễn thông).
// Database có CHECK cùng luật (xem schema.sql). Thêm khóa mới thì sửa cả hai chỗ.
export const COHORT_PATTERN = /^(AT(1[2-9]|2[0-3])|CT([1-9]|1[01])|DT([1-9]|10))$/;

// Chuẩn hóa (bỏ khoảng trắng, viết hoa) rồi kiểm tra; sai thì trả null
export function toCohort(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const cohort = value.trim().toUpperCase();
  return COHORT_PATTERN.test(cohort) ? cohort : null;
}
