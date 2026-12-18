"use client";

import { useEffect, useState } from "react";
import { CalendarDays } from "lucide-react";
import AdminPageHead from "@/components/admin/AdminPageHead";
import KmaSelect from "@/components/ui/KmaSelect";
import { DataSkeleton, EmptyState, ErrorState } from "@/components/ui/DataStates";
import {
  getAdminScheduleClasses,
  getAdminClassSchedule,
  type AdminScheduleClass,
  type AdminScheduleSession,
} from "@/lib/adminApi";

export default function AdminSchedulePage() {
  const [classesReload, setClassesReload] = useState(0);
  const [scheduleReload, setScheduleReload] = useState(0);
  const [selectedClass, setSelectedClass] = useState("");
  const [classesState, setClassesState] = useState<{
    key: number | null;
    classes: AdminScheduleClass[];
    error: string | null;
  }>({ key: null, classes: [], error: null });
  const [scheduleState, setScheduleState] = useState<{
    key: string | null;
    sessions: AdminScheduleSession[];
    error: string | null;
  }>({ key: null, sessions: [], error: null });

  const classesLoading = classesState.key !== classesReload;
  const classes = classesState.classes;
  const className = classes.some((item) => item.class_name === selectedClass)
    ? selectedClass : classes[0]?.class_name ?? "";
  const scheduleKey = JSON.stringify([className, scheduleReload]);

  useEffect(() => {
    const controller = new AbortController();
    getAdminScheduleClasses(controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) setClassesState({ key: classesReload, classes: list, error: null });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setClassesState({
          key: classesReload,
          classes: [],
          error: error instanceof Error ? error.message : "Không thể tải danh sách lớp.",
        });
      });
    return () => controller.abort();
  }, [classesReload]);

  useEffect(() => {
    if (!className) return;
    const controller = new AbortController();
    getAdminClassSchedule(className, controller.signal)
      .then((sessions) => {
        if (!controller.signal.aborted) setScheduleState({ key: scheduleKey, sessions, error: null });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setScheduleState({
          key: scheduleKey,
          sessions: [],
          error: error instanceof Error ? error.message : "Không thể tải lịch học của lớp.",
        });
      });
    // Hủy yêu cầu cũ khi đổi lớp, tránh hiện lịch của lớp trước.
    return () => controller.abort();
  }, [className, scheduleKey]);

  const sessions = [...scheduleState.sessions].sort((a, b) =>
    a.weekday - b.weekday || a.start_period - b.start_period || a.start_date.localeCompare(b.start_date),
  );

  return (
    <div className="admin-stack">
      <AdminPageHead icon={CalendarDays} title="Lịch học" desc="Lịch học do sinh viên tự nhập từ qldt, gộp theo lớp. Chỉ xem." />
      {classesLoading ? (
        <DataSkeleton variant="table" count={4} />
      ) : classesState.error ? (
        <ErrorState title="Không thể tải danh sách lớp" message={classesState.error} onRetry={() => setClassesReload((tick) => tick + 1)} />
      ) : classes.length === 0 ? (
        <EmptyState title="Chưa có sinh viên nào nhập lịch học" description="Lịch học sẽ xuất hiện khi sinh viên tự nhập từ qldt." />
      ) : (
        <>
          <div className="admin-filters">
            <KmaSelect
              ariaLabel="Chọn lớp"
              value={className}
              onChange={setSelectedClass}
              options={classes.map((item) => ({
                value: item.class_name,
                label: `Lớp ${item.class_name} · ${item.students_imported} sinh viên đã nhập`,
              }))}
            />
          </div>
          {scheduleState.key !== scheduleKey ? (
            <DataSkeleton variant="table" count={4} />
          ) : scheduleState.error ? (
            <ErrorState title="Không thể tải lịch học của lớp" message={scheduleState.error} onRetry={() => setScheduleReload((tick) => tick + 1)} />
          ) : sessions.length === 0 ? (
            <EmptyState title="Chưa có sinh viên nào nhập lịch học" description={`Chưa có dữ liệu lịch học của lớp ${className}.`} />
          ) : (
            <section className="admin-card">
              <div className="admin-card-head">
                <h2 className="admin-card-title">Danh sách buổi học — Lớp {className}</h2>
                <span className="admin-badge admin-badge--gold admin-num">{sessions.length} buổi/tuần</span>
              </div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr><th>Thứ</th><th>Tiết</th><th>Môn học</th><th>Phòng</th><th>Khoảng ngày</th><th>Sinh viên</th></tr>
                  </thead>
                  <tbody>
                    {sessions.map((session, index) => (
                      <tr key={`${scheduleKey}-${index}`}>
                        <td>{session.weekday === 8 ? "CN" : `Thứ ${session.weekday}`}</td>
                        <td className="admin-num" data-label="Tiết">{session.start_period}–{session.end_period}</td>
                        <td className="admin-cell-main">
                          <strong className="admin-cell-title">{session.subject_name}</strong>
                          <span className="admin-subtext">{session.subject_code}</span>
                        </td>
                        <td data-label="Phòng">{session.room || "Chưa có phòng"}</td>
                        <td className="admin-num" data-label="Khoảng ngày">{session.start_date} – {session.end_date}</td>
                        <td className="admin-num">{session.student_count} SV</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
