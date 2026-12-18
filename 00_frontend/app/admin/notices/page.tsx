"use client";

import { useCallback, useEffect, useState } from "react";
import { Megaphone, Plus, Trash2 } from "lucide-react";
import AdminPageHead from "@/components/admin/AdminPageHead";
import AdminConfirm from "@/components/admin/AdminConfirm";
import AdminMakeupNoticeForm from "@/components/admin/AdminMakeupNoticeForm";
import BottomSheet from "@/components/ui/BottomSheet";
import { DataSkeleton, EmptyState, ErrorState } from "@/components/ui/DataStates";
import { getAdminScheduleClasses } from "@/lib/adminApi";
import {
  CLASS_NOTICE_LABELS,
  createClassNotice,
  deleteClassNotice,
  getAdminClassNotices,
  type ClassNotice,
  type ClassNoticeInput,
  type ClassNoticeType,
} from "@/lib/classNoticeApi";

const TYPE_BADGE: Record<ClassNoticeType, string> = {
  cancel: "admin-badge--crimson-soft",
  room_change: "admin-badge--blue",
  makeup: "admin-badge--jade",
};

// "2026-12-21" -> "21/12/2026"
const formatDate = (iso: string) => iso.split("-").reverse().join("/");

export default function AdminNoticesPage() {
  const [reloadTick, setReloadTick] = useState(0);
  const [state, setState] = useState<{ key: number | null; notices: ClassNotice[]; classes: string[]; error: string | null }>(
    { key: null, notices: [], classes: [], error: null },
  );
  const [isFormOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ClassNotice | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const reload = useCallback(() => setReloadTick((tick) => tick + 1), []);
  const isLoading = state.key !== reloadTick;

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([getAdminClassNotices(controller.signal), getAdminScheduleClasses(controller.signal)])
      .then(([notices, classes]) =>
        setState({ key: reloadTick, notices, classes: classes.map((c) => c.class_name), error: null }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setState({ key: reloadTick, notices: [], classes: [], error: err instanceof Error ? err.message : "Không thể tải thông báo." });
      });
    return () => controller.abort();
  }, [reloadTick]);

  async function handleCreate(input: ClassNoticeInput) {
    setBusy(true);
    setMessage(null);
    try {
      await createClassNotice(input);
      setFormOpen(false);
      setMessage(`Đã đăng thông báo cho lớp ${input.class_name}.`);
      reload();
    } catch (err: unknown) {
      setMessage(err instanceof Error ? err.message : "Không thể tạo thông báo.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    setMessage(null);
    try {
      await deleteClassNotice(deleteTarget.id);
      setMessage("Đã xóa thông báo.");
      setDeleteTarget(null);
      reload();
    } catch (err: unknown) {
      setDeleteTarget(null);
      setMessage(err instanceof Error ? err.message : "Không thể xóa thông báo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-stack">
      <AdminPageHead icon={Megaphone} title="Thông báo lớp" desc="Báo nghỉ học, đổi phòng hoặc học bù cho một lớp. Sinh viên của lớp thấy ở trang Lịch học.">
        <button type="button" className="admin-btn admin-btn--primary" onClick={() => { setMessage(null); setFormOpen(true); }} disabled={isLoading || state.classes.length === 0}>
          <Plus size={16} aria-hidden="true" />
          Tạo thông báo
        </button>
      </AdminPageHead>

      {message && <div className="admin-toast" role="alert">{message}</div>}

      {isLoading ? (
        <DataSkeleton variant="table" count={4} />
      ) : state.error ? (
        <ErrorState title="Không thể tải thông báo lớp" message={state.error} onRetry={reload} />
      ) : state.notices.length === 0 ? (
        <EmptyState
          title="Chưa có thông báo nào"
          description={state.classes.length === 0 ? "Chưa có lớp nào nhập lịch học nên chưa thể tạo thông báo." : "Bấm Tạo thông báo để báo nghỉ, đổi phòng hoặc học bù cho một lớp."}
          actionLabel="Tải lại"
          onAction={reload}
        />
      ) : (
        <ul className="admin-notice-list">
          {state.notices.map((n) => (
            <li key={n.id} className="admin-subcard">
              <div className="admin-notice-badges">
                <span className={`admin-badge ${TYPE_BADGE[n.notice_type]}`}>{CLASS_NOTICE_LABELS[n.notice_type]}</span>
                <span className="admin-badge">{n.class_name}</span>
                <span className="admin-badge admin-num">{formatDate(n.notice_date)}</span>
                {n.start_period !== null && <span className="admin-badge admin-num">Tiết {n.start_period}–{n.end_period}</span>}
                {n.room && <span className="admin-badge">Phòng {n.room}</span>}
              </div>
              <strong>{n.subject_name}</strong>
              {n.note && <p className="admin-notice-body">{n.note}</p>}
              <div className="admin-actions admin-actions--end">
                <button type="button" className="admin-btn admin-btn--sm admin-btn--danger" onClick={() => setDeleteTarget(n)} aria-label={`Xóa thông báo: ${n.subject_name}, lớp ${n.class_name}`}>
                  <Trash2 size={14} aria-hidden="true" />
                  Xóa
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <BottomSheet open={isFormOpen} title="Tạo thông báo lớp" onClose={() => { if (!busy) setFormOpen(false); }}>
        {isFormOpen && (
          <AdminMakeupNoticeForm classNames={state.classes} busy={busy} onSubmit={handleCreate} onCancel={() => setFormOpen(false)} />
        )}
      </BottomSheet>
      <AdminConfirm
        open={deleteTarget !== null}
        title="Xóa thông báo?"
        message={<>
          <p>Sinh viên của lớp sẽ không còn thấy thông báo này.</p>
          <p className="admin-subtext">{deleteTarget && `${CLASS_NOTICE_LABELS[deleteTarget.notice_type]} · ${deleteTarget.class_name} · ${deleteTarget.subject_name}`}</p>
        </>}
        confirmLabel="Xóa thông báo"
        busy={busy}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
