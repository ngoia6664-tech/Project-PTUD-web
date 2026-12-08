"use client";

import { Pencil, Trash2 } from "lucide-react";
import type { AdminCourseItem } from "@/lib/mock/admin";

/**
 * Bảng môn học trong chương trình đào tạo (/admin/courses, tab Môn học).
 * Thêm/sửa mở dialog ở trang; xóa đi qua hộp thoại xác nhận.
 */

interface AdminCourseManagerProps {
  courses: AdminCourseItem[];
  onEdit: (course: AdminCourseItem) => void;
  onDelete: (course: AdminCourseItem) => void;
}

export default function AdminCourseManager({ courses, onEdit, onDelete }: AdminCourseManagerProps) {
  return (
    <section className="admin-card admin-card--flush">
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Mã môn</th>
              <th>Tên học phần</th>
              <th>Tín chỉ</th>
              <th>Kỳ</th>
              <th>Ngành</th>
              <th className="admin-th-actions">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {courses.length === 0 ? (
              <tr>
                <td colSpan={6} className="admin-empty-cell">
                  Không có môn học khớp bộ lọc.
                </td>
              </tr>
            ) : (
              courses.map((course) => (
                <tr key={course.id}>
                  <td className="admin-num admin-code-cell">{course.code}</td>
                  <td className="admin-cell-main">
                    <strong className="admin-cell-title">{course.name}</strong>
                    <span className="admin-subtext">{course.category === "bat-buoc" ? "Bắt buộc" : "Tự chọn"}</span>
                  </td>
                  <td className="admin-num" data-label="Tín chỉ">
                    {course.credits}
                  </td>
                  <td className="admin-num admin-nowrap">Kỳ {course.semester}</td>
                  <td>
                    <span className="admin-badge admin-badge--blue">{course.major}</span>
                  </td>
                  <td className="admin-cell-actions">
                    <div className="admin-actions">
                      <button
                        type="button"
                        className="admin-btn admin-btn--sm"
                        onClick={() => onEdit(course)}
                        aria-label={`Sửa: ${course.name}`}
                      >
                        <Pencil size={13} aria-hidden="true" />
                        Sửa
                      </button>
                      <button
                        type="button"
                        className="admin-btn admin-btn--danger admin-btn--sm"
                        onClick={() => onDelete(course)}
                        aria-label={`Xóa: ${course.name}`}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                        Xóa
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
