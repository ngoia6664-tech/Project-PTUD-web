/**
 * Tuần học kỳ (như cổng qldt): tuần 1 là tuần chứa ngày bắt đầu sớm nhất của lịch.
 * Cả hai tham số là Thứ Hai của tuần. Dùng Date.UTC để giờ mùa hè không làm lệch số ngày.
 */
export function getSemesterWeek(monday: Date, semesterStartMonday: Date): number {
  const a = Date.UTC(monday.getFullYear(), monday.getMonth(), monday.getDate());
  const b = Date.UTC(
    semesterStartMonday.getFullYear(),
    semesterStartMonday.getMonth(),
    semesterStartMonday.getDate(),
  );
  return Math.round((a - b) / (7 * 86_400_000)) + 1;
}
