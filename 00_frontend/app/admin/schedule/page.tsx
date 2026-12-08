"use client";

import { useState } from "react";
import { CalendarDays, Info, Pencil, Trash2 } from "lucide-react";
import AdminPageHead from "@/components/admin/AdminPageHead";
import AdminScheduleForm from "@/components/admin/AdminScheduleForm";
import AdminMakeupNoticeForm from "@/components/admin/AdminMakeupNoticeForm";
import KmaSegmentedTabs from "@/components/ui/KmaSegmentedTabs";
import {
  DataSkeleton,
  EmptyState,
  ErrorState,
} from "@/components/ui/DataStates";
import { useDemoState } from "@/components/ui/useDemoState";
import { WEEK_DAYS } from "@/lib/mock/dashboard";
import {
  ADMIN_CLASS_OPTIONS,
  MOCK_ADMIN_NOTICES_RESPONSE,
  MOCK_ADMIN_SCHEDULE_RESPONSE,
  type AdminMakeupNotice,
  type AdminScheduleEvent,
} from "@/lib/mock/admin";

/**
 * Trang Quản lý Lịch học chung (/admin/schedule).
 * GHI CHÚ QUAN TRỌNG: nhóm chưa chốt lịch do sinh viên tự nhập hay admin nhập.
 * Hỗ trợ trạng thái dữ liệu qua ?demo=loading|empty|error.
 */
export default function AdminSchedulePage() {
  // nhóm chưa chốt lịch do sinh viên tự nhập hay admin nhập
  const { demoMode, retryDemo } = useDemoState();
  const [selectedClass, setSelectedClass] = useState<string>(
    ADMIN_CLASS_OPTIONS[0],
  );
  const [events, setEvents] = useState<AdminScheduleEvent[]>(
    MOCK_ADMIN_SCHEDULE_RESPONSE.data,
  );
  const [notices, setNotices] = useState<AdminMakeupNotice[]>(
    MOCK_ADMIN_NOTICES_RESPONSE.data,
  );
  const [editingEvent, setEditingEvent] = useState<AdminScheduleEvent | null>(
    null,
  );
  const [toast, setToast] = useState<string | null>(null);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 3200);
  }

  const classEvents = events
    .filter((ev) => ev.classCode === selectedClass)
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startPeriod - b.startPeriod);

  function handleSaveEvent(saved: AdminScheduleEvent) {
    setEvents((prev) => {
      const exists = prev.some((ev) => ev.id === saved.id);
      if (exists) return prev.map((ev) => (ev.id === saved.id ? saved : ev));
      return [...prev, saved];
    });
    setEditingEvent(null);
    showToast(`Đã cập nhật bản mẫu: lưu buổi học ${saved.courseCode} cho lớp ${saved.classCode}.`);
  }

  function handleDeleteEvent(ev: AdminScheduleEvent) {
    setEvents((prev) => prev.filter((item) => item.id !== ev.id));
    if (editingEvent?.id === ev.id) setEditingEvent(null);
    showToast(`Đã cập nhật bản mẫu: xóa buổi ${ev.courseCode} của lớp ${ev.classCode}.`);
  }

  function handlePublishNotice(newNotice: AdminMakeupNotice) {
    setNotices((prev) => [newNotice, ...prev]);
    showToast(`Đã cập nhật bản mẫu: tạo thông báo cho lớp ${newNotice.classCode}.`);
  }

  return (
    <div className="admin-stack">
      <AdminPageHead
        icon={CalendarDays}
        title="Lịch lớp"
        desc="Chọn lớp để quản lý buổi học, mô phỏng nhập CSV và gửi thông báo nghỉ/dạy bù."
      />

      <KmaSegmentedTabs
        ariaLabel="Chọn lớp học phần"
        value={selectedClass}
        onChange={(cls) => {
          setSelectedClass(cls);
          setEditingEvent(null);
        }}
        options={ADMIN_CLASS_OPTIONS.map((cls) => ({ value: cls, label: `Lớp ${cls}` }))}
      />

      <div className="admin-note-banner">
        <Info size={18} style={{ flex: "none", marginTop: 2 }} aria-hidden="true" />
        <span>
          <strong>Lưu ý nghiệp vụ:</strong> Hiện nhóm chưa chốt lịch do sinh viên tự nhập hay admin nhập — màn hình này được dựng sẵn làm phương án quản trị tập trung.
        </span>
      </div>

      {toast && (
        <div className="admin-toast" role="status">
          {toast}
        </div>
      )}

      {demoMode === "loading" ? (
        <DataSkeleton variant="table" count={4} />
      ) : demoMode === "error" ? (
        <ErrorState
          title="Không thể tải lịch học của lớp"
          message="Đã có lỗi khi tải thời khóa biểu từ hệ thống quản trị. Vui lòng thử lại."
          onRetry={retryDemo}
        />
      ) : demoMode === "empty" ? (
        <EmptyState
          title={`Lớp ${selectedClass} chưa có lịch học`}
          description="Bạn có thể nhập tệp CSV thời khóa biểu hoặc thêm từng buổi học mới."
          actionLabel="Tải lại lịch mẫu"
          onAction={retryDemo}
        />
      ) : (
        <>
          <section className="admin-card">
            <div className="admin-card-head">
              <h2 className="admin-card-title">
                Danh sách buổi học — Lớp {selectedClass}
              </h2>
              <span className="admin-badge admin-badge--gold admin-num">
                {classEvents.length} buổi/tuần
              </span>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Mã HP</th>
                    <th>Tên học phần</th>
                    <th>Thứ</th>
                    <th>Khung giờ</th>
                    <th>Phòng</th>
                    <th>Giảng viên</th>
                    <th className="admin-th-actions">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {classEvents.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="admin-empty-cell">
                        Lớp {selectedClass} chưa có buổi học nào.
                      </td>
                    </tr>
                  ) : (
                    classEvents.map((ev) => {
                      const dayLabel =
                        WEEK_DAYS.find((d) => d.day === ev.dayOfWeek)?.label ?? "";
                      return (
                        <tr key={ev.id}>
                          <td className="admin-code-cell">{ev.courseCode}</td>
                          <td className="admin-cell-main">
                            <strong className="admin-cell-title">{ev.courseName}</strong>
                          </td>
                          <td data-label="Thứ">{dayLabel}</td>
                          <td className="admin-num" data-label="Giờ">
                            Tiết {ev.startPeriod}–{ev.endPeriod} ({ev.startTime}–{ev.endTime})
                          </td>
                          <td data-label="Phòng">{ev.room}</td>
                          <td data-label="Giảng viên">{ev.lecturer}</td>
                          <td className="admin-cell-actions">
                            <div className="admin-actions">
                              <button
                                type="button"
                                className="admin-btn admin-btn--sm"
                                onClick={() => setEditingEvent(ev)}
                                aria-label={`Sửa buổi ${ev.courseName}, ${dayLabel}`}
                              >
                                <Pencil size={13} aria-hidden="true" />
                                Sửa
                              </button>
                              <button
                                type="button"
                                className="admin-btn admin-btn--danger admin-btn--sm"
                                onClick={() => handleDeleteEvent(ev)}
                                aria-label={`Xóa buổi ${ev.courseName}, ${dayLabel}`}
                              >
                                <Trash2 size={13} aria-hidden="true" />
                                Xóa
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <div className="admin-two-col">
            <AdminScheduleForm
              key={editingEvent?.id ?? selectedClass}
              selectedClass={selectedClass}
              initialEvent={editingEvent}
              onSave={handleSaveEvent}
              onCancelEdit={() => setEditingEvent(null)}
              onCsvSelected={(fileName) =>
                showToast(
                  `Đã chọn tệp CSV "${fileName}" (giao diện mẫu, chưa import backend).`,
                )
              }
            />

            <AdminMakeupNoticeForm
              selectedClass={selectedClass}
              notices={notices}
              onPublishNotice={handlePublishNotice}
            />
          </div>
        </>
      )}
    </div>
  );
}
