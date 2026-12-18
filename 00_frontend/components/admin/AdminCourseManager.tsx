"use client";

import type { AdminCurriculumCourse } from "@/lib/adminApi";

/** Mỗi dòng là một môn của một khóa; quản trị viên chỉ xem. */
export default function AdminCourseManager({ courses }: { courses: AdminCurriculumCourse[] }) {
  return (
    <section className="admin-card admin-card--flush">
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Khóa</th>
              <th>Mã</th>
              <th>Tên</th>
              <th>TC</th>
              <th>Khối kiến thức</th>
              <th>Phân loại</th>
              <th>Sinh viên</th>
            </tr>
          </thead>
          <tbody>
            {courses.length === 0 ? (
              <tr><td colSpan={7} className="admin-empty-cell">Không có môn học khớp bộ lọc.</td></tr>
            ) : courses.map((course) => (
              <tr key={`${course.course_code}-${course.cohort ?? "none"}`}>
                <td className="admin-code-cell" data-label="Khóa">{course.cohort ?? "Chưa rõ"}</td>
                <td className="admin-code-cell">{course.course_code}</td>
                <td className="admin-cell-main"><strong className="admin-cell-title">{course.course_name}</strong></td>
                <td className="admin-num" data-label="TC">{course.credits}</td>
                <td data-label="Khối kiến thức">{course.block_name || "Chưa phân khối"}</td>
                <td>{course.is_elective ? <span className="admin-badge admin-badge--blue">Tự chọn</span> : <span className="admin-subtext">Bắt buộc</span>}</td>
                <td className="admin-num">{course.student_count} SV đã nhập</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
